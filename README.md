# FP-Pemweb-Kelompok-9 — RuangAksi

Platform Informasi Isu Sosial, Kampanye Donasi, dan Transparansi Dampak di Indonesia.

**INFORM • SUPPORT • IMPACT**

Monorepo final project Pemrograman Web — Kelompok 9.

## Analisis Singkat

RuangAksi menghubungkan tiga pilar dalam satu platform: **INFORM** (isu sosial
dan berita terkurasi dengan tautan sumber asli), **SUPPORT** (kampanye donasi
yang dimoderasi: DRAFT → SUBMITTED → UNDER_REVIEW → PUBLISHED), dan
**IMPACT** (transparansi dana: donasi diverifikasi admin melalui transaksi
multi-record, laporan penyaluran dipublikasikan, dashboard agregasi read-time).

Alur inti: organisasi mendaftar → admin verifikasi → organisasi mengajukan
kampanye → admin moderasi → publikasi → donatur berdonasi + unggah bukti →
admin verifikasi (status + audit log + agregasi dana dalam SATU transaksi) →
organisasi melaporkan penyaluran → publik memantau dashboard.

| Direktori | Isi |
|---|---|
| `backend/` | API Express + Prisma + PostgreSQL |
| `frontend/` | React (Vite) + React Router + Tailwind CSS |
| `docs/` | Spesifikasi, rencana kerja, ERD, bukti pengujian |

## ERD (Entity Relationship Diagram)

Relasi database utama (skema lengkap: `backend/prisma/schema.prisma`,
diagram lengkap: `docs/Final_Project_RuangAksi.docx` §4):

```
User 1──1 Organization        (organisasi milik satu user)
User 1──* Donation            (donatur → donasi)
User 1──* AuditLog             (aktor aksi tercatat)
Campaign *──1 Organization     (kampanye milik organisasi)
Campaign *──1 Issue            (kampanye terkait satu isu)
Issue *──* News                (relasi M2M lewat IssueNews)
Donation 1──* DonationAllocation  (induk-detail: alokasi dana)
Campaign 1──* DisbursementReport  (laporan penyaluran + bukti)
```

Status utama — Campaign: DRAFT → SUBMITTED → UNDER_REVIEW → PUBLISHED →
CLOSED (+ REJECTED / WITHDRAWN); Donation: PENDING → PROOF_SUBMITTED →
VERIFIED / REJECTED; Organization: PENDING → VERIFIED / REJECTED.

## Cara Menjalankan (localhost)

### 0. Database PostgreSQL

Opsi A — Docker (disarankan untuk demo):

```bash
docker compose up -d
```

Opsi B — PostgreSQL lokal / Neon: salin `backend/.env.example` → `backend/.env`
dan sesuaikan `DATABASE_URL`.

### 1. Backend

```bash
cd backend
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev        # http://localhost:3000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173 (proxy /api -> :3000)
```

## Menjalankan Tes

Test suite backend (90 test) berjalan terhadap server yang sudah hidup
dengan data seed:

```bash
# pastikan backend sudah jalan (langkah 1 di atas) lalu:
cd backend
npm test
```

Reset data demo ke kondisi awal (drop + migrasi + seed ulang):

```bash
cd backend
npm run db:reset
```

## Akun Demo (seed)

| Role | Email | Password |
|---|---|---|
| Admin | admin@ruangaksi.test | admin123 |
| Organisasi (VERIFIED) | org1@ruangaksi.test | org123 |
| Organisasi (VERIFIED) | org2@ruangaksi.test | org123 |
| Organisasi (PENDING) | org3@ruangaksi.test | org123 |
| Donatur | donatur1@ruangaksi.test | donatur123 |

Panel akun demo di halaman login hanya tampil saat mode development
(`npm run dev`), tidak ikut ter-bundle saat build produksi.

## Dokumentasi

- `docs/Final_Project_RuangAksi.docx` — spesifikasi lengkap (analisis, proses
  bisnis, aturan bisnis, ERD, API, pengujian, Lampiran A/B/C)
- `docs/Rencana Kerja RuangAksi.docx` — pembagian tugas & timeline
- `docs/B-api-issue-news-campaign.md` — kontrak API domain isu/berita/kampanye
- `docs/bukti-uji/` — **bukti pengujian** (screenshot alur §7.1, negative
  case §7.2, konsistensi dashboard §7.3) — lihat `docs/bukti-uji/README.md`

## Screenshot

Screenshot alur demo, negative case, dan dashboard tersimpan di
`docs/bukti-uji/` (23 bukti). Contoh kunci:

- Alur sukses: `13-verified.png` (verifikasi donasi), `13b-dashboard-change.png`
  (dashboard bertambah tepat Rp 150.000)
- Negative case: `19-org3-blocked.png` (login PENDING ditolak),
  `24-alloc-err.png` (alokasi melebihi nominal → 422 rollback)
- Konsistensi: `21-dashboard-consistency.png`, `22-pagination-p2.png`

## Kontribusi Anggota

| Anggota | Nama | NRP | Area Utama |
|---|---|---|---|
| A | Muhammad Syihan Zhafiri | 5027251052 | Backend: Auth, User & Organization (+ audit) |
| B | Annabel Clarissa | 5027251016 | Backend: Issue, News & Campaign (state machine) |
| C | Atik Putri Matulina | 5027251128 | Backend: Donation, Report, Database & Dashboard |
| D | Nabila Nafisatus Zuhro | 5027251073 | Frontend React (22 halaman, komponen reusable) |

Setiap anggota menulis kode domainnya sendiri beserta unit-test wajib
(happy path + negative case); integrasi melalui 6 PR dengan review silang
sebelum merge (lihat riwayat Pull Request).

## Catatan Scope

- Pembayaran disimulasikan: donatur mengunggah bukti transfer, admin
  memverifikasi. Tidak ada pemrosesan dana nyata / payment gateway.
- Berita dicatat sebagai metadata + tautan sumber asli (nama media, tanggal,
  URL); tidak menyalin isi artikel. Berita seed berlabel DEMO.
- Trending dihitung dari data internal (berita terbit & aktivitas kampanye
  7 hari), bukan tren nasional real-time.
