# API Anggota B — Issue, News & Campaign

Kontrak dasar: `docs/Final_Project_RuangAksi.docx` §5.2–5.3. Dokumen ini mencatat
perilaku yang diimplementasikan, termasuk **tambahan** di luar kontrak (ditandai ➕)
agar Anggota D bisa memakainya langsung. Respons sukses `{ data, meta? }`,
error `{ message, errors? }`. Kolom Decimal (`targetAmount`, `raisedAmount`)
dikirim sebagai **string** — konversi dengan `Number()` di frontend.

## State machine kampanye (aturan R1)

```
DRAFT ──submit──▶ SUBMITTED ──review──▶ UNDER_REVIEW ──approve──▶ PUBLISHED ──close──▶ CLOSED
  ▲                  │                       │
 (edit)           withdraw                 reject
                     ▼                       ▼
                 WITHDRAWN               REJECTED ──(edit + submit ulang)──▶ SUBMITTED
```

| Aksi | Dari | Ke | Aktor | Audit |
|---|---|---|---|---|
| submit | DRAFT, REJECTED | SUBMITTED | pemilik (org VERIFIED) | CAMPAIGN_SUBMIT |
| review | SUBMITTED | UNDER_REVIEW | admin | CAMPAIGN_REVIEW |
| approve | UNDER_REVIEW | PUBLISHED | admin | CAMPAIGN_PUBLISH |
| reject | UNDER_REVIEW | REJECTED (+alasan) | admin | CAMPAIGN_REJECT |
| withdraw ➕ | SUBMITTED | WITHDRAWN | pemilik | CAMPAIGN_WITHDRAW |
| close | PUBLISHED | CLOSED | admin / pemilik | CAMPAIGN_CLOSE |

Perpindahan status = `updateMany` bersyarat status asal + audit log dalam satu
`prisma.$transaction` (aman untuk request bersamaan). WITHDRAWN & CLOSED = status akhir.

**Urutan pemeriksaan** (kode status konsisten): 401 belum login → 403 peran/kepemilikan
salah → 404 tidak ada → 409 status tidak mengizinkan aksi → 422 aturan bisnis/validasi.

## Campaign — `/api/campaigns`

| Method | Path | Akses | Catatan |
|---|---|---|---|
| GET | `/api/campaigns` | publik | Default PUBLISHED. `?status=CLOSED` untuk kampanye selesai. Filter `q, issueId, category`; `sort=newest\|oldest\|title_asc\|title_desc\|ending_soon\|target_desc`; `page, limit`. Tiap item: `organization`, `issue`, `raisedAmount` (SUM donasi VERIFIED), `donationCount`. |
| GET | `/api/campaigns?mine=true` ➕ | ORGANIZATION | Semua status milik organisasinya; `&status=DRAFT,REJECTED` (koma). Untuk halaman *Kelola kampanye*. |
| GET | `/api/campaigns?status=SUBMITTED,UNDER_REVIEW` ➕ | ADMIN | Antrean moderasi. Status non-publik oleh tamu/donatur → 403. |
| GET | `/api/campaigns/:id` | publik | PUBLISHED/CLOSED terlihat semua; status lain hanya admin & pemilik (selain itu 404). Berisi `organization`, `issue`, `reports[]`, `raisedAmount`, `donationCount`, `rejectionReason` (hanya admin/pemilik), `allowedActions` ➕. |
| POST | `/api/campaigns` | ORGANIZATION | Buat DRAFT. Body: `issueId, title, description, category, targetAmount, startAt, endAt`. Isu harus PUBLISHED. |
| PUT | `/api/campaigns/:id` | pemilik | Field parsial; hanya DRAFT/REJECTED (selain itu 409). |
| DELETE | `/api/campaigns/:id` ➕ | pemilik | Hanya DRAFT. |
| POST | `/api/campaigns/:id/submit` | pemilik | Wajib org VERIFIED (403), periode belum berakhir (422). Membersihkan `rejectionReason`. |
| POST | `/api/campaigns/:id/withdraw` ➕ | pemilik | SUBMITTED → WITHDRAWN. |
| POST | `/api/campaigns/:id/review` | ADMIN | |
| POST | `/api/campaigns/:id/approve` | ADMIN | Org harus VERIFIED, periode belum berakhir (422). |
| POST | `/api/campaigns/:id/reject` | ADMIN | Body `{ reason }` (min 5 karakter), 422 bila kosong. |
| POST | `/api/campaigns/:id/close` | ADMIN / pemilik | |

`allowedActions` (➕) berisi subset `edit, delete, submit, withdraw, review, approve, reject, close`
sesuai peran pemanggil dan status kampanye — pakai untuk menampilkan/menyembunyikan tombol
(server tetap memvalidasi ulang).

Kategori: `WILDLIFE | COMMUNITY | FOREST | CIVIC | OTHER`.

## Issue — `/api/issues`

| Method | Path | Akses | Catatan |
|---|---|---|---|
| GET | `/api/issues` | publik | Hanya PUBLISHED. Filter `q, category, location`; `sort=newest\|oldest\|title_asc\|title_desc`; `page, limit`. Tiap item punya `newsCount`, `campaignCount` (hanya yang PUBLISHED). Admin boleh `?status=`. |
| GET | `/api/issues/:id` | publik | `:id` boleh id **atau slug**. Berisi `news[]` (PUBLISHED, terbaru dulu) dan `campaigns[]` (PUBLISHED + `raisedAmount`). |
| POST | `/api/issues` | ADMIN | Dibuat DRAFT; `slug` otomatis unik bila tidak dikirim; `newsIds[]` opsional menautkan berita. |
| PUT | `/api/issues/:id` | ADMIN | Field parsial; `newsIds` (bila dikirim) **mengganti seluruh** relasi. |
| PATCH | `/api/issues/:id/status` | ADMIN | `{ status: PUBLISHED \| ARCHIVED }`. DRAFT→PUBLISHED/ARCHIVED, PUBLISHED→ARCHIVED, ARCHIVED→PUBLISHED; selain itu 409. |

## News — `/api/news`

| Method | Path | Akses | Catatan |
|---|---|---|---|
| GET | `/api/news` | publik | Hanya PUBLISHED. Filter `q, issueId, source, dari, sampai`; `sort`; `page, limit`. `sampai=2026-12-01` inklusif sampai akhir hari. Tiap item punya `issues[]`. Admin boleh `?status=`. |
| GET | `/api/news/:id` | publik | Metadata + `sourceName`, `sourceUrl`, `publishedAt`. |
| POST | `/api/news` | ADMIN | Dibuat DRAFT. `summary` maks 500 karakter (jangan salin artikel); `sourceUrl` harus http(s); `publishedAt` tidak boleh di masa depan; `issueIds[]` opsional. |
| PUT | `/api/news/:id` | ADMIN | `issueIds` (bila dikirim) mengganti seluruh relasi. |
| PATCH | `/api/news/:id/status` | ADMIN | Sama seperti isu. |

Relasi M2M ditulis dalam transaksi: id yang tidak dikenal → 422 dan **tidak ada perubahan parsial**.

## Trending (untuk Anggota C)

`trendingHandler` diekspor dari `src/routes/content.js`. Pasang di `routes/dashboard.js`:

```js
import { trendingHandler } from "./content.js";
router.get("/trending", trendingHandler);
```

Skor = berita PUBLISHED terbit ≤ 7 hari + 2 × kampanye PUBLISHED dibuat ≤ 7 hari
(rumus ikut dikirim di `meta.formula`; bukan tren real-time).

## Pemetaan bukti uji (spesifikasi §7.2)

| Skenario | Test |
|---|---|
| (+) organisasi terverifikasi mengajukan, admin menyetujui → PUBLISHED & tampil publik | `campaigns.test.js` — "DRAFT → SUBMITTED → UNDER_REVIEW → PUBLISHED…" |
| (−) organisasi PENDING mengajukan → 403 | "organisasi PENDING mengajukan kampanye → 403" |
| (−) ubah kampanye organisasi lain → 403, data tidak berubah | "…milik organisasi lain → 403, data tidak berubah" |
| (−) approve dua kali → 409 | "approve dua kali → 409" + "dua approve bersamaan" (R3) |
| (−) reject tanpa alasan → 422, status tidak berubah | "reject tanpa alasan → 422…" |
| Dashboard/list konsisten (§7.3) | "raisedAmount = SUM donasi VERIFIED", pagination `meta.total` = count DB |

Menjalankan: `npx prisma db seed` lalu `npm run dev` di terminal lain, kemudian
`npm test` (suite membutuhkan server yang sedang berjalan).
