import { test, before } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../lib/prisma.js";

// Uji wajib Anggota C (Rencana Kerja §2.3) + alur donasi lengkap.
// Jalankan terhadap dev server yang sudah hidup + data seed.
const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";

async function login(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `login gagal: ${email}`);
  return (res.headers.getSetCookie?.() ?? [])
    .filter((c) => c.startsWith("ruangaksi-session"))
    .map((c) => c.split(";")[0])
    .join("; ");
}

async function post(path, body, cookie) {
  return fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body ?? {}),
  });
}

async function get(path, cookie) {
  return fetch(`${BASE_URL}${path}`, { headers: cookie ? { Cookie: cookie } : {} });
}

async function uploadProof(donationId, cookie) {
  const form = new FormData();
  form.append("proof", new Blob([Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.from("-test")])], { type: "image/png" }), "bukti.png");
  return fetch(`${BASE_URL}/api/donations/${donationId}/proof`, {
    method: "POST",
    headers: { Cookie: cookie },
    body: form,
  });
}

async function verifiedTotal(campaignId) {
  const agg = await prisma.donation.aggregate({
    where: { campaignId, status: "VERIFIED" },
    _sum: { amount: true },
  });
  return Number(agg._sum.amount ?? 0);
}

let donor, donor2, admin, org1, org2, openCampaign, closedCampaign;

// Buat donasi baru yang sudah PROOF_SUBMITTED (siap diverifikasi)
async function donationReadyToVerify(amount) {
  const res = await post("/api/donations", { campaignId: openCampaign.id, amount }, donor);
  assert.equal(res.status, 201);
  const { data } = await res.json();
  const proof = await uploadProof(data.id, donor);
  assert.equal(proof.status, 200);
  return data;
}

before(async () => {
  donor = await login("donatur1@ruangaksi.test", "donatur123");
  donor2 = await login("donatur2@ruangaksi.test", "donatur123");
  admin = await login("admin@ruangaksi.test", "admin123");
  org1 = await login("org1@ruangaksi.test", "org123");
  org2 = await login("org2@ruangaksi.test", "org123");
  openCampaign = await prisma.campaign.findFirst({ where: { title: "Bantuan Satwa Terdampak Karhutla" } });
  closedCampaign = await prisma.campaign.findFirst({ where: { status: "CLOSED" } });
  assert.ok(openCampaign && closedCampaign, "data seed belum ada, jalankan npm run db:seed");
});

// ===== Uji wajib (−) =====

test("(−) donasi ke kampanye CLOSED → 422", async () => {
  const res = await post("/api/donations", { campaignId: closedCampaign.id, amount: 50000 }, donor);
  assert.equal(res.status, 422);
});

test("(−) alokasi melebihi nominal → 422 dan donasi induk ikut di-rollback", async () => {
  const before = await prisma.donation.count();
  const res = await post(
    "/api/donations",
    {
      campaignId: openCampaign.id,
      amount: 50000,
      allocations: [
        { type: "WILDLIFE", amount: 40000 },
        { type: "FOREST", amount: 30000 },
      ],
    },
    donor
  );
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.ok(body.errors.allocations);
  assert.equal(await prisma.donation.count(), before, "tidak boleh ada donasi yang tersimpan");
});

test("(−) verifikasi donasi VERIFIED untuk kedua kalinya → 409, tidak terhitung ganda", async () => {
  const d = await donationReadyToVerify(70000);
  const first = await post(`/api/donations/${d.id}/verify`, {}, admin);
  assert.equal(first.status, 200);
  const totalAfterFirst = await verifiedTotal(openCampaign.id);

  const second = await post(`/api/donations/${d.id}/verify`, {}, admin);
  assert.equal(second.status, 409);
  assert.equal(await verifiedTotal(openCampaign.id), totalAfterFirst);

  const logs = await prisma.auditLog.count({ where: { entityId: d.id, action: "DONATION_VERIFY" } });
  assert.equal(logs, 1);
});

test("(−) dua verifikasi barengan → tepat satu 200, satu 409", async () => {
  const d = await donationReadyToVerify(30000);
  const results = await Promise.all([
    post(`/api/donations/${d.id}/verify`, {}, admin),
    post(`/api/donations/${d.id}/verify`, {}, admin),
  ]);
  const statuses = results.map((r) => r.status).sort();
  assert.deepEqual(statuses, [200, 409]);
});

// ===== Uji wajib (+) =====

test("(+) alur penuh: buat → upload bukti → verifikasi → total dana naik tepat sekali", async () => {
  const before = await verifiedTotal(openCampaign.id);

  const created = await post(
    "/api/donations",
    {
      campaignId: openCampaign.id,
      amount: 100000,
      allocations: [
        { type: "WILDLIFE", amount: 60000, note: "Pakan satwa" },
        { type: "FOREST", amount: 40000 },
      ],
    },
    donor
  );
  assert.equal(created.status, 201);
  const { data } = await created.json();
  assert.equal(data.status, "PENDING");
  assert.equal(data.allocations.length, 2);
  assert.ok(data.referenceCode);

  const proof = await uploadProof(data.id, donor);
  assert.equal(proof.status, 200);
  assert.equal((await proof.json()).data.status, "PROOF_SUBMITTED");

  const verify = await post(`/api/donations/${data.id}/verify`, {}, admin);
  assert.equal(verify.status, 200);
  const verified = (await verify.json()).data;
  assert.equal(verified.status, "VERIFIED");
  assert.ok(verified.verifiedAt);

  assert.equal(await verifiedTotal(openCampaign.id), before + 100000);
  assert.equal(verified.campaignTotal, before + 100000);
});

// ===== Aturan lain =====

test("verifikasi donasi yang belum ada bukti → 409", async () => {
  const res = await post("/api/donations", { campaignId: openCampaign.id, amount: 20000 }, donor);
  const { data } = await res.json();
  const verify = await post(`/api/donations/${data.id}/verify`, {}, admin);
  assert.equal(verify.status, 409);
});

test("donatur tidak bisa verifikasi → 403", async () => {
  const d = await donationReadyToVerify(15000);
  const res = await post(`/api/donations/${d.id}/verify`, {}, donor);
  assert.equal(res.status, 403);
});

test("upload bukti donasi milik orang lain → 404", async () => {
  const res = await post("/api/donations", { campaignId: openCampaign.id, amount: 20000 }, donor);
  const { data } = await res.json();
  const proof = await uploadProof(data.id, donor2);
  assert.equal(proof.status, 404);
});

test("reject: tanpa alasan → 422, dengan alasan → REJECTED + rejectionReason", async () => {
  const d = await donationReadyToVerify(25000);
  const noReason = await post(`/api/donations/${d.id}/reject`, {}, admin);
  assert.equal(noReason.status, 422);

  const res = await post(`/api/donations/${d.id}/reject`, { reason: "Nominal di bukti tidak sesuai" }, admin);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.status, "REJECTED");
  assert.equal(body.data.rejectionReason, "Nominal di bukti tidak sesuai");

  const verifyAfter = await post(`/api/donations/${d.id}/verify`, {}, admin);
  assert.equal(verifyAfter.status, 409);
});

test("my-donations hanya berisi donasi milik sendiri + pagination", async () => {
  const res = await get("/api/my-donations?limit=5", donor2);
  assert.equal(res.status, 200);
  const body = await res.json();
  const me = await (await get("/api/me", donor2)).json();
  assert.ok(body.meta);
  assert.ok(body.data.every((d) => d.donorId === me.data.id));
});

test("antrean admin default PROOF_SUBMITTED, urut terlama dulu", async () => {
  await donationReadyToVerify(12000);
  const res = await get("/api/admin/donations", admin);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.data.length >= 1);
  assert.ok(body.data.every((d) => d.status === "PROOF_SUBMITTED"));
  const times = body.data.map((d) => new Date(d.createdAt).getTime());
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

// ===== Laporan penyaluran =====

test("laporan: publik bisa lihat ringkasan dana kampanye", async () => {
  const res = await get(`/api/campaigns/${openCampaign.id}/reports`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(Array.isArray(body.data.reports));
  assert.equal(typeof body.data.summary.remaining, "number");
});

test("laporan: organisasi lain → 403, melebihi sisa dana → 422, valid → 201", async () => {
  const payload = {
    amount: 50000,
    purpose: "Pembelian pakan satwa evakuasi",
    recipientOrPartner: "Pusat Rehabilitasi Satwa Demo",
    reportDate: new Date().toISOString(),
  };
  const notOwner = await post(`/api/campaigns/${openCampaign.id}/reports`, payload, org2);
  assert.equal(notOwner.status, 403);

  const tooMuch = await post(`/api/campaigns/${openCampaign.id}/reports`, { ...payload, amount: 999999999 }, org1);
  assert.equal(tooMuch.status, 422);

  const created = await post(`/api/campaigns/${openCampaign.id}/reports`, payload, org1);
  assert.equal(created.status, 201);
  const report = (await created.json()).data;
  const logs = await prisma.auditLog.count({ where: { entityId: report.id, action: "REPORT_CREATE" } });
  assert.equal(logs, 1);
});

// ===== Dashboard =====

test("dashboard summary publik berisi 3 pilar", async () => {
  const res = await get("/api/dashboard/summary");
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.role, "PUBLIC");
  assert.ok(body.data.pillars.inform);
  assert.ok(body.data.pillars.support);
  assert.ok(body.data.pillars.impact);
  assert.equal(body.data.me, null);
});

test("dashboard summary admin berisi antrean + audit terbaru", async () => {
  const res = await get("/api/dashboard/summary", admin);
  const body = await res.json();
  assert.equal(body.data.role, "ADMIN");
  assert.equal(typeof body.data.me.queue.donationsToVerify, "number");
  assert.ok(Array.isArray(body.data.me.recentAudit));
});

test("dashboard trending 7 hari dari data internal", async () => {
  const res = await get("/api/dashboard/trending");
  assert.equal(res.status, 200);
  const body = await res.json();
  // data = array datar isu berperingkat (kontrak frontend, Lampiran C);
  // rincian per-kategori berpindah ke meta.
  assert.ok(Array.isArray(body.data));
  assert.equal(body.meta.windowDays, 7);
  assert.ok(Array.isArray(body.meta.campaigns));
  assert.ok(Array.isArray(body.meta.news));
});

// ===== Uji seam frontend-backend (perbaikan review PR #6) =====
// Kontrak bentuk respons yang dibaca frontend D (Lampiran C) dikunci di sini
// supaya perubahan nama field di masa depan langsung gagal tes.

test("seam: POST /donations menerima referenceCode dari donatur (B.1)", async () => {
  const res = await post("/api/donations", {
    campaignId: openCampaign.id,
    amount: 25000,
    referenceCode: "SEAM-" + Date.now(),
  }, donor);
  assert.equal(res.status, 201);
  const { data } = await res.json();
  assert.equal(data.referenceCode.startsWith("SEAM-"), true);
  await prisma.donation.deleteMany({ where: { id: data.id } }).catch(() => {});
});

test("seam: referenceCode duplikat → 409 (P2002)", async () => {
  const code = "DUP-" + Date.now();
  const first = await post("/api/donations", { campaignId: openCampaign.id, amount: 25000, referenceCode: code }, donor);
  assert.equal(first.status, 201);
  const { data: created } = await first.json();
  const second = await post("/api/donations", { campaignId: openCampaign.id, amount: 25000, referenceCode: code }, donor2);
  assert.equal(second.status, 409);
  const body = await second.json();
  assert.match(body.message, /sudah ada|bertentangan/i);
  await prisma.donation.delete({ where: { id: created.id } }).catch(() => {});
});

test("seam: proof JSON {proofUrl} diterima (mode simulasi frontend)", async () => {
  const created = await post("/api/donations", { campaignId: openCampaign.id, amount: 30000 }, donor);
  assert.equal(created.status, 201);
  const { data } = await created.json();
  const res = await post(`/api/donations/${data.id}/proof`, { proofUrl: "https://contoh.org/bukti.jpg" }, donor);
  assert.equal(res.status, 200);
  const { data: updated } = await res.json();
  assert.equal(updated.status, "PROOF_SUBMITTED");
  assert.equal(updated.proofUrl, "https://contoh.org/bukti.jpg");
  await prisma.donation.delete({ where: { id: data.id } }).catch(() => {});
});

test("seam: proof JSON dengan scheme tidak valid → 422", async () => {
  const created = await post("/api/donations", { campaignId: openCampaign.id, amount: 30000 }, donor);
  const { data } = await created.json();
  const res = await post(`/api/donations/${data.id}/proof`, { proofUrl: "javascript:alert(1)" }, donor);
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.ok(body.errors.proofUrl);
  await prisma.donation.delete({ where: { id: data.id } }).catch(() => {});
});

test("seam: /dashboard/summary memuat field level-atas yang dibaca Dashboard.jsx", async () => {
  const res = await get("/api/dashboard/summary");
  assert.equal(res.status, 200);
  const { data } = await res.json();
  for (const key of [
    "totalDisbursed",
    "totalVerifiedDonations",
    "totalDonors",
    "activeCampaigns",
    "recentTransactions",
  ]) {
    assert.ok(key in data, `field ${key} hilang dari summary`);
  }
  assert.ok(Array.isArray(data.recentTransactions));
  if (data.recentTransactions.length > 0) {
    const tx = data.recentTransactions[0];
    assert.ok(tx.referenceCode !== undefined);
    assert.ok(tx.amount !== undefined);
  }
});

test("seam: /dashboard/trending mengembalikan ARRAY datar dengan score + ?limit", async () => {
  const res = await get("/api/dashboard/trending?limit=3");
  assert.equal(res.status, 200);
  const { data } = await res.json();
  assert.ok(Array.isArray(data), "data harus array datar untuk Home/Dashboard.jsx");
  assert.ok(data.length <= 3, "?limit=3 dihormati");
  if (data.length > 0) {
    assert.ok(data[0].score !== undefined, "item.score wajib ada");
    assert.ok(data[0].title !== undefined);
    assert.ok(data[0].slug !== undefined);
  }
});

test("seam: laporan menerima evidenceUrl JSON (mode simulasi OrgReports.jsx)", async () => {
  // Kampanye milik org1 (openCampaign) — org login punya akses.
  const res = await post(`/api/campaigns/${openCampaign.id}/reports`, {
    amount: 10000,
    purpose: "Uji seam evidenceUrl JSON",
    recipientOrPartner: "Mitra Uji",
    reportDate: new Date().toISOString().slice(0, 10),
    evidenceUrl: "https://contoh.org/bukti-penyaluran.jpg",
  }, org1);
  assert.equal(res.status, 201);
  const { data } = await res.json();
  assert.equal(data.evidenceUrl, "https://contoh.org/bukti-penyaluran.jpg");
  await prisma.disbursementReport.delete({ where: { id: data.id } }).catch(() => {});
});
