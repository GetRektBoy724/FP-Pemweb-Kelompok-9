import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../lib/prisma.js";
import {
  http, stamp, adminCookie, newDonor, newOrg, seedIssueId,
  campaignBody, newDraft, advance, daysFromNow,
} from "./b-helpers.js";

// Suite Anggota B — state machine kampanye (aturan R1/R3), kepemilikan, validasi,
// list/filter/pagination, dan konsistensi progres dana. Dijalankan terhadap
// server yang sudah berjalan (lihat smoke.test.js).

const auditCount = (entityId, action) => prisma.auditLog.count({ where: { entityId, action } });
const dbStatus = async (id) => (await prisma.campaign.findUnique({ where: { id } })).status;

// ===================================================== (+) ALUR PENUH
test("(+) DRAFT → SUBMITTED → UNDER_REVIEW → PUBLISHED, tampil publik, 3 audit log", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("flow");
  const admin = await adminCookie();
  const title = `Alur Penuh ${stamp}`;
  const draft = await newDraft(cookie, issueId, { title });
  assert.equal(draft.status, "DRAFT");
  assert.deepEqual(draft.allowedActions.sort(), ["delete", "edit", "submit"]);

  // draft belum terlihat publik
  const hidden = await http("GET", `/api/campaigns?q=${encodeURIComponent(title)}`);
  assert.equal(hidden.body.data.length, 0);
  assert.equal((await http("GET", `/api/campaigns/${draft.id}`)).status, 404);

  const sub = await http("POST", `/api/campaigns/${draft.id}/submit`, { cookie, body: {} });
  assert.equal(sub.status, 200);
  assert.equal(sub.body.data.status, "SUBMITTED");
  const rev = await http("POST", `/api/campaigns/${draft.id}/review`, { cookie: admin, body: {} });
  assert.equal(rev.body.data.status, "UNDER_REVIEW");
  const app = await http("POST", `/api/campaigns/${draft.id}/approve`, { cookie: admin, body: {} });
  assert.equal(app.status, 200);
  assert.equal(app.body.data.status, "PUBLISHED");

  const pub = await http("GET", `/api/campaigns?q=${encodeURIComponent(title)}`);
  assert.equal(pub.body.data.length, 1);
  assert.equal(pub.body.data[0].raisedAmount, "0");
  assert.ok(pub.body.data[0].organization.name);
  const detail = await http("GET", `/api/campaigns/${draft.id}`);
  assert.equal(detail.status, 200);
  assert.ok(Array.isArray(detail.body.data.reports));

  for (const action of ["CAMPAIGN_SUBMIT", "CAMPAIGN_REVIEW", "CAMPAIGN_PUBLISH"]) {
    assert.equal(await auditCount(draft.id, action), 1, `audit ${action}`);
  }
});

// ============================================= (−) ORGANISASI PENDING
test("(−) organisasi PENDING mengajukan kampanye → 403, status tetap DRAFT", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("pending", { verified: false });
  const draft = await newDraft(cookie, issueId);
  const res = await http("POST", `/api/campaigns/${draft.id}/submit`, { cookie, body: {} });
  assert.equal(res.status, 403);
  assert.equal(await dbStatus(draft.id), "DRAFT");
  assert.equal(await auditCount(draft.id, "CAMPAIGN_SUBMIT"), 0);
});

// =============================================== (−) KEPEMILIKAN
test("(−) organisasi mengubah/menghapus/mengajukan kampanye milik organisasi lain → 403, data tidak berubah", async () => {
  const issueId = await seedIssueId();
  const owner = await newOrg("owner");
  const other = await newOrg("other");
  const draft = await newDraft(owner.cookie, issueId, { title: `Milik Owner ${stamp}` });

  const put = await http("PUT", `/api/campaigns/${draft.id}`, { cookie: other.cookie, body: { title: "Dibajak organisasi lain" } });
  assert.equal(put.status, 403);
  assert.equal((await http("DELETE", `/api/campaigns/${draft.id}`, { cookie: other.cookie })).status, 403);
  assert.equal((await http("POST", `/api/campaigns/${draft.id}/submit`, { cookie: other.cookie, body: {} })).status, 403);

  const row = await prisma.campaign.findUnique({ where: { id: draft.id } });
  assert.equal(row.title, `Milik Owner ${stamp}`);
  assert.equal(row.status, "DRAFT");
});

test("peran: donatur → 403, tamu → 401 pada aksi tulis kampanye", async () => {
  const issueId = await seedIssueId();
  const donor = await newDonor("rolecheck");
  assert.equal((await http("POST", "/api/campaigns", { cookie: donor.cookie, body: campaignBody(issueId) })).status, 403);
  assert.equal((await http("POST", "/api/campaigns", { body: campaignBody(issueId) })).status, 401);
  const org = await newOrg("roleadmin");
  const draft = await newDraft(org.cookie, issueId);
  // organisasi tidak boleh memakai aksi khusus admin
  for (const action of ["review", "approve", "reject"]) {
    assert.equal((await http("POST", `/api/campaigns/${draft.id}/${action}`, { cookie: org.cookie, body: { reason: "coba-coba" } })).status, 403, action);
  }
});

// ================================================ (−) APPROVE GANDA
test("(−) approve dua kali → 409, audit PUBLISH tetap satu", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("double");
  const admin = await adminCookie();
  const draft = await newDraft(cookie, issueId);
  await advance(draft.id, cookie, "PUBLISHED");

  const again = await http("POST", `/api/campaigns/${draft.id}/approve`, { cookie: admin, body: {} });
  assert.equal(again.status, 409);
  assert.equal(await dbStatus(draft.id), "PUBLISHED");
  assert.equal(await auditCount(draft.id, "CAMPAIGN_PUBLISH"), 1);
});

test("R3: dua approve bersamaan → tepat satu berhasil, satu 409, satu audit log", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("race");
  const admin = await adminCookie();
  const draft = await newDraft(cookie, issueId);
  await advance(draft.id, cookie, "UNDER_REVIEW");

  const results = await Promise.all([
    http("POST", `/api/campaigns/${draft.id}/approve`, { cookie: admin, body: {} }),
    http("POST", `/api/campaigns/${draft.id}/approve`, { cookie: admin, body: {} }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(await auditCount(draft.id, "CAMPAIGN_PUBLISH"), 1);
});

// ================================================== (−) REJECT
test("(−) reject tanpa alasan → 422, status tetap UNDER_REVIEW; dengan alasan → REJECTED + audit", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("reject");
  const admin = await adminCookie();
  const draft = await newDraft(cookie, issueId);
  await advance(draft.id, cookie, "UNDER_REVIEW");

  const none = await http("POST", `/api/campaigns/${draft.id}/reject`, { cookie: admin, body: {} });
  assert.equal(none.status, 422);
  assert.ok(none.body.errors.reason);
  const blank = await http("POST", `/api/campaigns/${draft.id}/reject`, { cookie: admin, body: { reason: "   " } });
  assert.equal(blank.status, 422);
  assert.equal(await dbStatus(draft.id), "UNDER_REVIEW");
  assert.equal(await auditCount(draft.id, "CAMPAIGN_REJECT"), 0);

  const ok = await http("POST", `/api/campaigns/${draft.id}/reject`, { cookie: admin, body: { reason: "Rincian penggunaan dana belum jelas" } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.status, "REJECTED");
  assert.equal(ok.body.data.rejectionReason, "Rincian penggunaan dana belum jelas");
  const logs = await prisma.auditLog.findMany({ where: { entityId: draft.id, action: "CAMPAIGN_REJECT" } });
  assert.equal(logs.length, 1);
  assert.match(logs[0].detail, /Rincian penggunaan dana/);

  // alasan hanya terlihat pemilik/admin; publik tidak melihat kampanye REJECTED sama sekali
  assert.equal((await http("GET", `/api/campaigns/${draft.id}`)).status, 404);
  assert.equal((await http("GET", `/api/campaigns/${draft.id}`, { cookie })).body.data.rejectionReason, "Rincian penggunaan dana belum jelas");
});

test("(+) REJECTED → diperbaiki → diajukan ulang → SUBMITTED, alasan lama dibersihkan", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("resubmit");
  const admin = await adminCookie();
  const draft = await newDraft(cookie, issueId);
  await advance(draft.id, cookie, "UNDER_REVIEW");
  await http("POST", `/api/campaigns/${draft.id}/reject`, { cookie: admin, body: { reason: "Deskripsi kurang lengkap" } });

  const fix = await http("PUT", `/api/campaigns/${draft.id}`, {
    cookie,
    body: { description: "Deskripsi diperbaiki: tujuan, penerima manfaat, penanggung jawab, dan rincian penggunaan dana dijelaskan." },
  });
  assert.equal(fix.status, 200);
  assert.equal(fix.body.data.status, "REJECTED");
  const re = await http("POST", `/api/campaigns/${draft.id}/submit`, { cookie, body: {} });
  assert.equal(re.status, 200);
  assert.equal(re.body.data.status, "SUBMITTED");
  assert.equal(re.body.data.rejectionReason, null);
  assert.equal(await auditCount(draft.id, "CAMPAIGN_SUBMIT"), 2);
});

// ================================== (−) TRANSISI ILEGAL (R1) → 409
test("(−) transisi di luar state machine → 409 tanpa perubahan status", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("illegal");
  const admin = await adminCookie();
  const draft = await newDraft(cookie, issueId);

  // dari DRAFT: review/approve/reject/close/withdraw semuanya ilegal
  for (const [action, who, body] of [
    ["review", admin, {}], ["approve", admin, {}], ["reject", admin, { reason: "alasan valid" }],
    ["close", admin, {}], ["withdraw", cookie, {}],
  ]) {
    const r = await http("POST", `/api/campaigns/${draft.id}/${action}`, { cookie: who, body });
    assert.equal(r.status, 409, `${action} dari DRAFT harus 409`);
  }
  assert.equal(await dbStatus(draft.id), "DRAFT");

  await advance(draft.id, cookie, "PUBLISHED");
  // dari PUBLISHED: submit ulang, review, withdraw ilegal
  assert.equal((await http("POST", `/api/campaigns/${draft.id}/submit`, { cookie, body: {} })).status, 409);
  assert.equal((await http("POST", `/api/campaigns/${draft.id}/review`, { cookie: admin, body: {} })).status, 409);
  assert.equal((await http("POST", `/api/campaigns/${draft.id}/withdraw`, { cookie, body: {} })).status, 409);
  assert.equal(await dbStatus(draft.id), "PUBLISHED");
});

test("withdraw: SUBMITTED → WITHDRAWN (status akhir); ajukan lagi → 409", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("withdraw");
  const draft = await newDraft(cookie, issueId);
  await http("POST", `/api/campaigns/${draft.id}/submit`, { cookie, body: {} });

  const w = await http("POST", `/api/campaigns/${draft.id}/withdraw`, { cookie, body: {} });
  assert.equal(w.status, 200);
  assert.equal(w.body.data.status, "WITHDRAWN");
  assert.equal(await auditCount(draft.id, "CAMPAIGN_WITHDRAW"), 1);
  assert.equal((await http("POST", `/api/campaigns/${draft.id}/submit`, { cookie, body: {} })).status, 409);
  assert.equal((await http("PUT", `/api/campaigns/${draft.id}`, { cookie, body: { title: "Ubah setelah ditarik" } })).status, 409);
  assert.deepEqual(w.body.data.allowedActions, []);
});

test("close: pemilik menutup kampanye PUBLISHED; muncul di ?status=CLOSED; tutup lagi → 409", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("close");
  const draft = await newDraft(cookie, issueId, { title: `Ditutup ${stamp}` });
  await advance(draft.id, cookie, "PUBLISHED");

  const c = await http("POST", `/api/campaigns/${draft.id}/close`, { cookie, body: {} });
  assert.equal(c.status, 200);
  assert.equal(c.body.data.status, "CLOSED");
  assert.equal(await auditCount(draft.id, "CAMPAIGN_CLOSE"), 1);

  const closedList = await http("GET", `/api/campaigns?status=CLOSED&q=${encodeURIComponent(`Ditutup ${stamp}`)}`);
  assert.equal(closedList.body.data.length, 1);
  const defaultList = await http("GET", `/api/campaigns?q=${encodeURIComponent(`Ditutup ${stamp}`)}`);
  assert.equal(defaultList.body.data.length, 0, "daftar default hanya PUBLISHED");
  assert.equal((await http("GET", `/api/campaigns/${draft.id}`)).status, 200, "detail CLOSED tetap publik (laporan tetap bisa dibaca)");
  assert.equal((await http("POST", `/api/campaigns/${draft.id}/close`, { cookie, body: {} })).status, 409);
});

// ================================================== VALIDASI
test("validasi create: target ≤ 0, periode terbalik, isu tak dikenal, kategori salah → 422", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("validate");

  const zero = await http("POST", "/api/campaigns", { cookie, body: campaignBody(issueId, { targetAmount: 0 }) });
  assert.equal(zero.status, 422);
  assert.ok(zero.body.errors.targetAmount);

  const period = await http("POST", "/api/campaigns", { cookie, body: campaignBody(issueId, { startAt: daysFromNow(10), endAt: daysFromNow(5) }) });
  assert.equal(period.status, 422);
  assert.ok(period.body.errors.endAt);

  const issue = await http("POST", "/api/campaigns", { cookie, body: campaignBody("tidak-ada-isu-ini") });
  assert.equal(issue.status, 422);
  assert.ok(issue.body.errors.issueId);

  const cat = await http("POST", "/api/campaigns", { cookie, body: campaignBody(issueId, { category: "BOGUS" }) });
  assert.equal(cat.status, 422);
  assert.ok(cat.body.errors.category);

  const empty = await http("POST", "/api/campaigns", { cookie, body: {} });
  assert.equal(empty.status, 422);
  assert.ok(empty.body.errors.title && empty.body.errors.issueId);
});

test("submit kampanye yang periodenya sudah berakhir → 422", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("expired");
  const draft = await newDraft(cookie, issueId, { startAt: daysFromNow(-10), endAt: daysFromNow(-1) });
  const res = await http("POST", `/api/campaigns/${draft.id}/submit`, { cookie, body: {} });
  assert.equal(res.status, 422);
  assert.ok(res.body.errors.endAt);
  assert.equal(await dbStatus(draft.id), "DRAFT");
});

test("edit hanya saat DRAFT/REJECTED; hapus hanya DRAFT", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("editdel");

  const d1 = await newDraft(cookie, issueId);
  const upd = await http("PUT", `/api/campaigns/${d1.id}`, { cookie, body: { title: "Judul baru yang valid", targetAmount: "7500000" } });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.data.title, "Judul baru yang valid");
  assert.equal(upd.body.data.targetAmount, "7500000");
  assert.equal((await http("PUT", `/api/campaigns/${d1.id}`, { cookie, body: {} })).status, 422);
  assert.equal((await http("PUT", `/api/campaigns/${d1.id}`, { cookie, body: { endAt: daysFromNow(-50) } })).status, 422, "endAt sebelum startAt");

  await advance(d1.id, cookie, "PUBLISHED");
  assert.equal((await http("PUT", `/api/campaigns/${d1.id}`, { cookie, body: { title: "Ubah saat publish" } })).status, 409);
  assert.equal((await http("DELETE", `/api/campaigns/${d1.id}`, { cookie })).status, 409);

  const d2 = await newDraft(cookie, issueId);
  const del = await http("DELETE", `/api/campaigns/${d2.id}`, { cookie });
  assert.equal(del.status, 200);
  assert.equal(await prisma.campaign.count({ where: { id: d2.id } }), 0);
  assert.equal((await http("GET", `/api/campaigns/${d2.id}`, { cookie })).status, 404);
});

// ====================================== LIST: FILTER, SORT, PAGINATION
test("list publik: hanya PUBLISHED; status non-publik → 403; status invalid → 422", async () => {
  const res = await http("GET", "/api/campaigns?limit=100");
  assert.equal(res.status, 200);
  assert.ok(res.body.data.length > 0);
  assert.ok(res.body.data.every((c) => c.status === "PUBLISHED"));
  assert.ok(res.body.data.every((c) => !("rejectionReason" in c)));
  assert.equal((await http("GET", "/api/campaigns?status=DRAFT")).status, 403);
  assert.equal((await http("GET", "/api/campaigns?status=SUBMITTED,PUBLISHED")).status, 403);
  const bad = await http("GET", "/api/campaigns?status=BOGUS");
  assert.equal(bad.status, 422);
  assert.ok(bad.body.errors.status);
  assert.equal((await http("GET", "/api/campaigns?category=BOGUS")).status, 422);
});

test("list: filter category/issueId/q, sort, dan pagination konsisten dengan database", async () => {
  const total = await prisma.campaign.count({ where: { status: "PUBLISHED" } });
  const p1 = await http("GET", "/api/campaigns?limit=2&page=1&sort=title_asc");
  assert.equal(p1.body.meta.total, total, "meta.total = agregasi seluruh data, bukan halaman pertama");
  assert.equal(p1.body.meta.totalPages, Math.max(1, Math.ceil(total / 2)));
  assert.ok(p1.body.data.length <= 2);

  // pagination tidak menduplikasi/melewatkan data
  const ids = [];
  for (let page = 1; page <= p1.body.meta.totalPages; page++) {
    const r = await http("GET", `/api/campaigns?limit=2&page=${page}&sort=title_asc`);
    ids.push(...r.body.data.map((c) => c.id));
  }
  assert.equal(ids.length, total);
  assert.equal(new Set(ids).size, total);

  const ending = (await http("GET", "/api/campaigns?limit=100&sort=ending_soon")).body.data.map((c) => Date.parse(c.endAt));
  assert.deepEqual(ending, [...ending].sort((a, b) => a - b), "ending_soon: endAt naik");
  const biggest = (await http("GET", "/api/campaigns?limit=100&sort=target_desc")).body.data.map((c) => Number(c.targetAmount));
  assert.deepEqual(biggest, [...biggest].sort((a, b) => b - a), "target_desc: target turun");

  const wildlife = await http("GET", "/api/campaigns?category=WILDLIFE&limit=100");
  assert.ok(wildlife.body.data.every((c) => c.category === "WILDLIFE"));
  assert.equal(wildlife.body.meta.total, await prisma.campaign.count({ where: { status: "PUBLISHED", category: "WILDLIFE" } }));

  const issueId = await seedIssueId();
  const byIssue = await http("GET", `/api/campaigns?issueId=${issueId}&limit=100`);
  assert.ok(byIssue.body.data.every((c) => c.issueId === issueId));

  const q = await http("GET", "/api/campaigns?q=KARHUTLA&limit=100");
  assert.ok(q.body.data.length >= 1, "pencarian tidak peka huruf besar/kecil");
});

test("mine=true: organisasi melihat semua statusnya; admin memfilter antrean; donatur/tamu ditolak", async () => {
  const issueId = await seedIssueId();
  const { cookie } = await newOrg("mine");
  const admin = await adminCookie();
  const draft = await newDraft(cookie, issueId, { title: `Mine Draft ${stamp}` });
  const sub = await newDraft(cookie, issueId, { title: `Mine Sub ${stamp}` });
  await http("POST", `/api/campaigns/${sub.id}/submit`, { cookie, body: {} });

  const mine = await http("GET", "/api/campaigns?mine=true&limit=100", { cookie });
  assert.equal(mine.status, 200);
  assert.deepEqual(mine.body.data.map((c) => c.id).sort(), [draft.id, sub.id].sort());
  const onlyDraft = await http("GET", "/api/campaigns?mine=true&status=DRAFT", { cookie });
  assert.deepEqual(onlyDraft.body.data.map((c) => c.id), [draft.id]);

  const queue = await http("GET", `/api/campaigns?status=SUBMITTED,UNDER_REVIEW&q=${encodeURIComponent(`Mine Sub ${stamp}`)}`, { cookie: admin });
  assert.equal(queue.status, 200);
  assert.equal(queue.body.data.length, 1);

  assert.equal((await http("GET", "/api/campaigns?mine=true")).status, 401);
  const donor = await newDonor("minedonor");
  assert.equal((await http("GET", "/api/campaigns?mine=true", { cookie: donor.cookie })).status, 403);
});

test("detail kampanye non-publik: pemilik & admin boleh, organisasi lain/tamu → 404", async () => {
  const issueId = await seedIssueId();
  const owner = await newOrg("vis-owner");
  const other = await newOrg("vis-other");
  const draft = await newDraft(owner.cookie, issueId);
  assert.equal((await http("GET", `/api/campaigns/${draft.id}`, { cookie: owner.cookie })).status, 200);
  assert.equal((await http("GET", `/api/campaigns/${draft.id}`, { cookie: await adminCookie() })).status, 200);
  assert.equal((await http("GET", `/api/campaigns/${draft.id}`, { cookie: other.cookie })).status, 404);
  assert.equal((await http("GET", `/api/campaigns/${draft.id}`)).status, 404);
  assert.equal((await http("GET", "/api/campaigns/id-tidak-ada")).status, 404);
});

// ================================ KONSISTENSI PROGRES DANA (§7.3)
test("raisedAmount = SUM donasi VERIFIED di database (list & detail)", async () => {
  const list = await http("GET", "/api/campaigns?limit=100");
  for (const c of list.body.data) {
    const agg = await prisma.donation.aggregate({ where: { campaignId: c.id, status: "VERIFIED" }, _sum: { amount: true }, _count: true });
    assert.equal(Number(c.raisedAmount), Number(agg._sum.amount ?? 0), `raisedAmount list ${c.title}`);
    assert.equal(c.donationCount, agg._count);
  }
  const first = list.body.data.find((c) => Number(c.raisedAmount) > 0) ?? list.body.data[0];
  const detail = await http("GET", `/api/campaigns/${first.id}`);
  assert.equal(detail.body.data.raisedAmount, first.raisedAmount);
});

test("detail kampanye CLOSED seed memuat laporan penyaluran", async () => {
  const closed = await prisma.campaign.findFirst({ where: { status: "CLOSED", reports: { some: {} } } });
  assert.ok(closed, "seed harus punya kampanye CLOSED dengan laporan");
  const detail = await http("GET", `/api/campaigns/${closed.id}`);
  assert.equal(detail.status, 200);
  assert.ok(detail.body.data.reports.length >= 1);
  assert.ok(detail.body.data.reports[0].purpose);
});
