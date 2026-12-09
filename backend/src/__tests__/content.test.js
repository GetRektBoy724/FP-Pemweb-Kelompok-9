import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../lib/prisma.js";
import { getTrendingIssues } from "../services/trending.service.js";
import { http, stamp, adminCookie, newDonor, daysFromNow } from "./b-helpers.js";

// Suite Anggota B — Issue, News, relasi M2M IssueNews, kurasi sumber, trending.

const issueBody = (over = {}) => ({
  title: `Isu Uji B ${stamp}`,
  category: "Lingkungan",
  summary: "Ringkasan isu uji untuk pengujian CRUD dan relasi berita.",
  location: "Jawa Timur",
  ...over,
});
const newsBody = (over = {}) => ({
  title: `Berita Uji B ${stamp}`,
  summary: "Ringkasan singkat hasil kurasi; isi artikel asli tidak disalin.",
  sourceName: "Media Uji",
  sourceUrl: "https://media-uji.example/artikel-1",
  publishedAt: daysFromNow(-1),
  ...over,
});
const links = (issueId) => prisma.issueNews.findMany({ where: { issueId }, orderBy: { newsId: "asc" } });

// ================================================ ISSUES: AKSES & CRUD
test("issues: tulis hanya ADMIN (tamu 401, donatur 403)", async () => {
  assert.equal((await http("POST", "/api/issues", { body: issueBody() })).status, 401);
  const donor = await newDonor("issue-role");
  assert.equal((await http("POST", "/api/issues", { cookie: donor.cookie, body: issueBody() })).status, 403);
  assert.equal((await http("PUT", "/api/issues/xyz", { cookie: donor.cookie, body: issueBody() })).status, 403);
  assert.equal((await http("PATCH", "/api/issues/xyz/status", { cookie: donor.cookie, body: { status: "PUBLISHED" } })).status, 403);
});

test("issues: create → DRAFT + slug otomatis unik; slug eksplisit bentrok → 409; validasi → 422", async () => {
  const admin = await adminCookie();
  const title = `Banjir Bandang Kota ${stamp}`;
  const a = await http("POST", "/api/issues", { cookie: admin, body: issueBody({ title }) });
  assert.equal(a.status, 201);
  assert.equal(a.body.data.status, "DRAFT");
  assert.equal(a.body.data.slug, `banjir-bandang-kota-${stamp}`);
  assert.deepEqual(a.body.data.news, []);

  const b = await http("POST", "/api/issues", { cookie: admin, body: issueBody({ title }) });
  assert.equal(b.status, 201);
  assert.equal(b.body.data.slug, `banjir-bandang-kota-${stamp}-2`);

  const dup = await http("POST", "/api/issues", { cookie: admin, body: issueBody({ title: "Judul lain", slug: a.body.data.slug }) });
  assert.equal(dup.status, 409);

  const bad = await http("POST", "/api/issues", { cookie: admin, body: { title: "x", slug: "Slug Salah!", summary: "pendek" } });
  assert.equal(bad.status, 422);
  assert.ok(bad.body.errors.title && bad.body.errors.slug && bad.body.errors.summary && bad.body.errors.category);
});

test("issues: DRAFT tidak terlihat publik; admin melihat & memfilter; publish membuatnya tampil", async () => {
  const admin = await adminCookie();
  const created = await http("POST", "/api/issues", { cookie: admin, body: issueBody({ title: `Draft Tersembunyi ${stamp}` }) });
  const { id, slug } = created.body.data;

  assert.equal((await http("GET", `/api/issues/${id}`)).status, 404);
  assert.equal((await http("GET", `/api/issues/${slug}`)).status, 404);
  const pubList = await http("GET", `/api/issues?q=${encodeURIComponent(`Draft Tersembunyi ${stamp}`)}`);
  assert.equal(pubList.body.data.length, 0);
  // publik tidak bisa memaksa status
  const forced = await http("GET", `/api/issues?status=DRAFT&q=${encodeURIComponent(`Draft Tersembunyi ${stamp}`)}`);
  assert.equal(forced.body.data.length, 0);

  const adminList = await http("GET", `/api/issues?status=DRAFT&q=${encodeURIComponent(`Draft Tersembunyi ${stamp}`)}`, { cookie: admin });
  assert.equal(adminList.body.data.length, 1);
  assert.equal((await http("GET", `/api/issues/${id}`, { cookie: admin })).status, 200);

  const pub = await http("PATCH", `/api/issues/${id}/status`, { cookie: admin, body: { status: "PUBLISHED" } });
  assert.equal(pub.status, 200);
  assert.equal(pub.body.data.status, "PUBLISHED");
  assert.equal((await http("GET", `/api/issues/${id}`)).status, 200);
  assert.equal((await http("GET", `/api/issues/${slug}`)).status, 200, "detail dapat diakses lewat slug");
});

test("issues: status — transisi sah saja (R1): PUBLISHED→PUBLISHED 409, DRAFT→DRAFT 422, ARCHIVED menyembunyikan", async () => {
  const admin = await adminCookie();
  const { id } = (await http("POST", "/api/issues", { cookie: admin, body: issueBody({ title: `Status Isu ${stamp}` }) })).body.data;

  assert.equal((await http("PATCH", `/api/issues/${id}/status`, { cookie: admin, body: { status: "BOGUS" } })).status, 422);
  assert.equal((await http("PATCH", `/api/issues/${id}/status`, { cookie: admin, body: { status: "DRAFT" } })).status, 422);
  assert.equal((await http("PATCH", "/api/issues/tidak-ada/status", { cookie: admin, body: { status: "PUBLISHED" } })).status, 404);

  assert.equal((await http("PATCH", `/api/issues/${id}/status`, { cookie: admin, body: { status: "PUBLISHED" } })).status, 200);
  assert.equal((await http("PATCH", `/api/issues/${id}/status`, { cookie: admin, body: { status: "PUBLISHED" } })).status, 409);
  assert.equal((await http("PATCH", `/api/issues/${id}/status`, { cookie: admin, body: { status: "ARCHIVED" } })).status, 200);
  assert.equal((await http("GET", `/api/issues/${id}`)).status, 404, "isu ARCHIVED hilang dari publik");
  assert.equal((await http("PATCH", `/api/issues/${id}/status`, { cookie: admin, body: { status: "ARCHIVED" } })).status, 409);
});

test("issues: PUT mengubah field; body kosong → 422; id tak ada → 404", async () => {
  const admin = await adminCookie();
  const { id } = (await http("POST", "/api/issues", { cookie: admin, body: issueBody({ title: `Ubah Isu ${stamp}` }) })).body.data;
  const upd = await http("PUT", `/api/issues/${id}`, { cookie: admin, body: { summary: "Ringkasan yang sudah diperbarui oleh admin.", location: "" } });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.data.summary, "Ringkasan yang sudah diperbarui oleh admin.");
  assert.equal(upd.body.data.location, null);
  assert.equal(upd.body.data.title, `Ubah Isu ${stamp}`);
  assert.equal((await http("PUT", `/api/issues/${id}`, { cookie: admin, body: {} })).status, 422);
  assert.equal((await http("PUT", "/api/issues/tidak-ada", { cookie: admin, body: { title: "Judul valid" } })).status, 404);
});

// ============================================ ISSUES: LIST & DETAIL
test("issues list: filter q/category/location, sort, pagination sesuai database", async () => {
  const total = await prisma.issue.count({ where: { status: "PUBLISHED" } });
  const r = await http("GET", "/api/issues?limit=2&page=1&sort=title_asc");
  assert.equal(r.body.meta.total, total);
  const ids = [];
  for (let p = 1; p <= r.body.meta.totalPages; p++) {
    ids.push(...(await http("GET", `/api/issues?limit=2&page=${p}&sort=title_asc`)).body.data.map((i) => i.id));
  }
  assert.equal(new Set(ids).size, total);

  const cat = await http("GET", "/api/issues?category=lingkungan");
  assert.ok(cat.body.data.length >= 1 && cat.body.data.every((i) => i.category.toLowerCase() === "lingkungan"));
  const q = await http("GET", "/api/issues?q=karhutla");
  assert.ok(q.body.data.some((i) => i.slug === "karhutla-2026"));
  const loc = await http("GET", "/api/issues?location=pesisir");
  assert.ok(loc.body.data.some((i) => i.slug === "banjir-rob-pesisir"));
  assert.equal((await http("GET", "/api/issues?sort=bogus")).status, 422);
  assert.equal((await http("GET", "/api/issues?status=BOGUS", { cookie: await adminCookie() })).status, 422);
});

test("issues list: newsCount & campaignCount hanya menghitung yang PUBLISHED", async () => {
  const list = await http("GET", "/api/issues?limit=100");
  for (const issue of list.body.data) {
    const news = await prisma.issueNews.count({ where: { issueId: issue.id, news: { status: "PUBLISHED" } } });
    const campaigns = await prisma.campaign.count({ where: { issueId: issue.id, status: "PUBLISHED" } });
    assert.equal(issue.newsCount, news, `newsCount ${issue.title}`);
    assert.equal(issue.campaignCount, campaigns, `campaignCount ${issue.title}`);
  }
});

test("issues detail: berita PUBLISHED terkait (terbaru dulu) + kampanye PUBLISHED dengan progres dana", async () => {
  const res = await http("GET", "/api/issues/karhutla-2026");
  assert.equal(res.status, 200);
  const issue = res.body.data;
  assert.ok(issue.news.length >= 3);
  assert.ok(issue.news.every((n) => n.status === "PUBLISHED" && n.sourceUrl && n.sourceName));
  const dates = issue.news.map((n) => Date.parse(n.publishedAt));
  assert.deepEqual(dates, [...dates].sort((a, b) => b - a));
  assert.ok(issue.campaigns.length >= 1);
  assert.ok(issue.campaigns.every((c) => c.status === "PUBLISHED" && "raisedAmount" in c));
});

// ====================================================== NEWS
test("news: tulis hanya ADMIN; validasi sumber (https, ringkasan ≤ 500, tidak di masa depan)", async () => {
  assert.equal((await http("POST", "/api/news", { body: newsBody() })).status, 401);
  const donor = await newDonor("news-role");
  assert.equal((await http("POST", "/api/news", { cookie: donor.cookie, body: newsBody() })).status, 403);

  const admin = await adminCookie();
  const js = await http("POST", "/api/news", { cookie: admin, body: newsBody({ sourceUrl: "javascript:alert(1)" }) });
  assert.equal(js.status, 422);
  assert.ok(js.body.errors.sourceUrl);
  const long = await http("POST", "/api/news", { cookie: admin, body: newsBody({ summary: "a".repeat(501) }) });
  assert.equal(long.status, 422);
  assert.ok(long.body.errors.summary);
  const future = await http("POST", "/api/news", { cookie: admin, body: newsBody({ publishedAt: daysFromNow(10) }) });
  assert.equal(future.status, 422);
  assert.ok(future.body.errors.publishedAt);
  const empty = await http("POST", "/api/news", { cookie: admin, body: {} });
  assert.equal(empty.status, 422);
  assert.ok(empty.body.errors.title && empty.body.errors.sourceName && empty.body.errors.sourceUrl && empty.body.errors.publishedAt);
});

test("news: create DRAFT tersembunyi dari publik; publish → tampil dengan nama media, tanggal, URL sumber", async () => {
  const admin = await adminCookie();
  const title = `Berita Alur ${stamp}`;
  const created = await http("POST", "/api/news", { cookie: admin, body: newsBody({ title }) });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.status, "DRAFT");
  const { id } = created.body.data;

  assert.equal((await http("GET", `/api/news/${id}`)).status, 404);
  assert.equal((await http("GET", `/api/news?q=${encodeURIComponent(title)}`)).body.data.length, 0);
  assert.equal((await http("GET", `/api/news?status=DRAFT&q=${encodeURIComponent(title)}`, { cookie: admin })).body.data.length, 1);

  await http("PATCH", `/api/news/${id}/status`, { cookie: admin, body: { status: "PUBLISHED" } });
  const detail = await http("GET", `/api/news/${id}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.sourceName, "Media Uji");
  assert.equal(detail.body.data.sourceUrl, "https://media-uji.example/artikel-1");
  assert.ok(detail.body.data.publishedAt);

  assert.equal((await http("PATCH", `/api/news/${id}/status`, { cookie: admin, body: { status: "PUBLISHED" } })).status, 409);
  await http("PATCH", `/api/news/${id}/status`, { cookie: admin, body: { status: "ARCHIVED" } });
  assert.equal((await http("GET", `/api/news/${id}`)).status, 404, "berita ARCHIVED hilang dari publik");
});

test("news list: filter issueId/source/dari/sampai/q, sort, pagination sesuai database", async () => {
  const total = await prisma.news.count({ where: { status: "PUBLISHED" } });
  const first = await http("GET", "/api/news?limit=3&page=1");
  assert.equal(first.body.meta.total, total);
  const ids = [];
  for (let p = 1; p <= first.body.meta.totalPages; p++) {
    ids.push(...(await http("GET", `/api/news?limit=3&page=${p}`)).body.data.map((n) => n.id));
  }
  assert.equal(ids.length, total);
  assert.equal(new Set(ids).size, total);

  const dates = first.body.data.map((n) => Date.parse(n.publishedAt));
  assert.deepEqual(dates, [...dates].sort((a, b) => b - a), "default terbaru dulu");

  const issueId = (await http("GET", "/api/issues/karhutla-2026")).body.data.id;
  const byIssue = await http("GET", `/api/news?issueId=${issueId}&limit=100`);
  assert.equal(byIssue.body.meta.total, await prisma.issueNews.count({ where: { issueId, news: { status: "PUBLISHED" } } }));
  assert.ok(byIssue.body.data.every((n) => n.issues.some((i) => i.id === issueId)));

  const src = await http("GET", "/api/news?source=warta&limit=100");
  assert.ok(src.body.data.length >= 1 && src.body.data.every((n) => /warta/i.test(n.sourceName)));

  const day = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
  const range = await http("GET", `/api/news?dari=${day}&sampai=${day}&limit=100`);
  assert.equal(range.body.meta.total, await prisma.news.count({
    where: { status: "PUBLISHED", publishedAt: { gte: new Date(`${day}T00:00:00.000Z`), lte: new Date(`${day}T23:59:59.999Z`) } },
  }), "sampai tanpa jam inklusif sampai akhir hari");

  const oldest = (await http("GET", "/api/news?sort=oldest&limit=100")).body.data.map((n) => Date.parse(n.publishedAt));
  assert.deepEqual(oldest, [...oldest].sort((a, b) => a - b));
  assert.equal((await http("GET", "/api/news?dari=bukan-tanggal")).status, 422);
  assert.equal((await http("GET", "/api/news?sort=bogus")).status, 422);
});

// ================================================ RELASI M2M
test("M2M: berita ↔ isu lewat IssueNews; PUT mengganti relasi; id tak dikenal → 422 tanpa perubahan parsial", async () => {
  const admin = await adminCookie();
  const i1 = (await http("POST", "/api/issues", { cookie: admin, body: issueBody({ title: `M2M Isu 1 ${stamp}` }) })).body.data;
  const i2 = (await http("POST", "/api/issues", { cookie: admin, body: issueBody({ title: `M2M Isu 2 ${stamp}` }) })).body.data;

  // satu berita relevan dengan dua isu
  const n1 = await http("POST", "/api/news", { cookie: admin, body: newsBody({ title: `M2M Berita 1 ${stamp}`, issueIds: [i1.id, i2.id, i1.id] }) });
  assert.equal(n1.status, 201);
  assert.deepEqual(n1.body.data.issues.map((i) => i.id).sort(), [i1.id, i2.id].sort(), "duplikat id diabaikan");
  assert.equal(await prisma.issueNews.count({ where: { newsId: n1.body.data.id } }), 2);

  // satu isu punya banyak berita (lewat newsIds)
  const n2 = (await http("POST", "/api/news", { cookie: admin, body: newsBody({ title: `M2M Berita 2 ${stamp}` }) })).body.data;
  const put = await http("PUT", `/api/issues/${i1.id}`, { cookie: admin, body: { newsIds: [n1.body.data.id, n2.id] } });
  assert.equal(put.status, 200);
  assert.deepEqual(put.body.data.news.map((n) => n.id).sort(), [n1.body.data.id, n2.id].sort());

  // id tak dikenal → 422, relasi lama utuh (transaksi rollback)
  const before = await links(i1.id);
  const bad = await http("PUT", `/api/issues/${i1.id}`, { cookie: admin, body: { summary: "Ringkasan baru yang valid dan cukup panjang.", newsIds: [n2.id, "id-tidak-ada"] } });
  assert.equal(bad.status, 422);
  assert.ok(bad.body.errors.newsIds);
  assert.deepEqual(await links(i1.id), before);
  const row = await prisma.issue.findUnique({ where: { id: i1.id } });
  assert.notEqual(row.summary, "Ringkasan baru yang valid dan cukup panjang.");

  // create dengan id tak dikenal → tidak ada berita/isu yatim
  const countBefore = await prisma.news.count();
  const badCreate = await http("POST", "/api/news", { cookie: admin, body: newsBody({ title: `M2M Gagal ${stamp}`, issueIds: ["id-tidak-ada"] }) });
  assert.equal(badCreate.status, 422);
  assert.equal(await prisma.news.count(), countBefore);

  // kosongkan relasi
  const clear = await http("PUT", `/api/issues/${i1.id}`, { cookie: admin, body: { newsIds: [] } });
  assert.deepEqual(clear.body.data.news, []);
  assert.equal(await prisma.issueNews.count({ where: { issueId: i1.id } }), 0);
  // berita n1 masih terhubung ke i2
  assert.equal(await prisma.issueNews.count({ where: { issueId: i2.id, newsId: n1.body.data.id } }), 1);
});

test("M2M: publik hanya melihat berita PUBLISHED di detail isu dan isu PUBLISHED di detail berita", async () => {
  const admin = await adminCookie();
  const issue = (await http("POST", "/api/issues", { cookie: admin, body: issueBody({ title: `Tampil Publik ${stamp}` }) })).body.data;
  const draftNews = (await http("POST", "/api/news", { cookie: admin, body: newsBody({ title: `Berita Draft ${stamp}`, issueIds: [issue.id] }) })).body.data;
  const pubNews = (await http("POST", "/api/news", { cookie: admin, body: newsBody({ title: `Berita Terbit ${stamp}`, issueIds: [issue.id] }) })).body.data;
  await http("PATCH", `/api/news/${pubNews.id}/status`, { cookie: admin, body: { status: "PUBLISHED" } });
  await http("PATCH", `/api/issues/${issue.id}/status`, { cookie: admin, body: { status: "PUBLISHED" } });

  const detail = await http("GET", `/api/issues/${issue.id}`);
  assert.deepEqual(detail.body.data.news.map((n) => n.id), [pubNews.id]);
  const adminDetail = await http("GET", `/api/issues/${issue.id}`, { cookie: admin });
  assert.deepEqual(adminDetail.body.data.news.map((n) => n.id).sort(), [draftNews.id, pubNews.id].sort());

  // isu diarsipkan → hilang dari detail berita publik, berita tetap ada
  await http("PATCH", `/api/issues/${issue.id}/status`, { cookie: admin, body: { status: "ARCHIVED" } });
  const news = await http("GET", `/api/news/${pubNews.id}`);
  assert.equal(news.status, 200);
  assert.deepEqual(news.body.data.issues, []);
});

// ====================================================== TRENDING
test("trending: skor = berita terbit 7 hari + 2 × kampanye PUBLISHED baru 7 hari; urut skor turun", async () => {
  const { items, meta } = await getTrendingIssues({ days: 7, limit: 50 });
  assert.ok(meta.formula.includes("7 hari"));
  assert.ok(items.length >= 1, "seed punya berita < 7 hari");
  const since = new Date(meta.since);
  for (const it of items) {
    const news = await prisma.issueNews.count({ where: { issueId: it.id, news: { status: "PUBLISHED", publishedAt: { gte: since } } } });
    const camps = await prisma.campaign.count({ where: { issueId: it.id, status: "PUBLISHED", createdAt: { gte: since } } });
    assert.equal(it.newsCount, news);
    assert.equal(it.campaignCount, camps);
    assert.equal(it.score, news + 2 * camps);
  }
  const scores = items.map((i) => i.score);
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
  const limited = await getTrendingIssues({ limit: 1 });
  assert.equal(limited.items.length, 1);
});
