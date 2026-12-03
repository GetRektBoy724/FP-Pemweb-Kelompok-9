# FP-Pemweb-Kelompok-9 — RuangAksi

Platform Informasi Isu Sosial, Kampanye Donasi, dan Transparansi Dampak di Indonesia.

**INFORM • SUPPORT • IMPACT**

Monorepo final project Pemrograman Web — Kelompok 9.

| Direktori | Isi |
|---|---|
| `backend/` | API Express + Prisma + PostgreSQL |
| `frontend/` | React (Vite) + React Router + Tailwind CSS |
| `docs/` | Spesifikasi, rencana kerja, ERD, bukti pengujian |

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

## Akun Demo (seed)

| Role | Email | Password |
|---|---|---|
| Admin | admin@ruangaksi.test | admin123 |
| Organisasi (VERIFIED) | org1@ruangaksi.test | org123 |
| Organisasi (VERIFIED) | org2@ruangaksi.test | org123 |
| Organisasi (PENDING) | org3@ruangaksi.test | org123 |
| Donatur | donatur1@ruangaksi.test | donatur123 |

## Dokumentasi

- `docs/Final_Project_RuangAksi.docx` — spesifikasi lengkap (analisis, proses
  bisnis, aturan bisnis, ERD, API, pengujian)
- `docs/Rencana Kerja RuangAksi.docx` — pembagian tugas & timeline

## Kontribusi Anggota

| Anggota | Area Utama |
|---|---|
| A | Backend: Auth, User & Organization |
| B | Backend: Issue, News & Campaign |
| C | Backend: Donation, Report, Database & Dashboard |
| D | Frontend React |

(Perbarui tabel ini dengan nama anggota.)

## Catatan Scope

- Pembayaran disimulasikan: donatur mengunggah bukti transfer, admin
  memverifikasi. Tidak ada pemrosesan dana nyata / payment gateway.
- Berita dicatat sebagai metadata + tautan sumber asli (nama media, tanggal,
  URL); tidak menyalin isi artikel. Berita seed berlabel DEMO.
- Trending dihitung dari data internal (berita terbit & aktivitas kampanye
  7 hari), bukan tren nasional real-time.
