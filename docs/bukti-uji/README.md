# Bukti Uji — RuangAksi

Rekaman pengujian sesuai Rencana Kerja Fase 3: alur sukses §7.1, negative
case §7.2, dan konsistensi dashboard §7.3. Screenshot diambil dari aplikasi
yang berjalan penuh (backend + frontend + seed) via browser otomatis.

Pengambilan ulang: jalankan backend + frontend, lalu ulangi skenario —
lihat README bagian "Menjalankan Tes".

## 1. Alur Sukses §7.1 (skenario demo utama)

| Bukti | Skenario | Screenshot |
|---|---|---|
| S1 | Halaman publik home render tanpa error | `01-home.png` |
| S2 | Login organisasi (Anggota A — auth) | `02-org1-login.png` |
| S3 | Organisasi membuat draft kampanye (Anggota B — state machine) | `03-draft-created.png` |
| S4 | Pengajuan kampanye → SUBMITTED | `04-submitted.png` |
| S5 | Admin mulai review → UNDER_REVIEW (moderasi) | `06-under-review.png` |
| S6 | Admin menyetujui → PUBLISHED | `07-published.png` |
| S7 | Kampanye tampil di daftar publik | `08-public-list.png` |
| S8 | Donatur membuat donasi Rp 150.000 dengan kode referensi (Anggota C) | `10-donation-pending.png` |
| S9 | Unggah bukti transfer → PROOF_SUBMITTED | `11-proof-submitted.png` |
| S10 | Donasi masuk antrean verifikasi admin | `12-admin-queue.png` |
| S11 | Admin memverifikasi → VERIFIED (transaksi multi-record §3.2) | `13-verified.png` |
| S12 | Dashboard: total dana bertambah tepat Rp 150.000 (1.050.000 → 1.200.000) | `13b-dashboard-change.png` |
| S13 | Organisasi menambah laporan penyaluran | `15-report-added.png` |

## 2. Negative Case §7.2

| Bukti | Skenario | Screenshot |
|---|---|---|
| N1 | Organisasi lain mengubah kampanye bukan miliknya → 403 | `16c-org2-403.png` |
| N2 | Tolak donasi tanpa alasan → 422 inline | `18-reject-no-reason.png` |
| N3 | Login akun organisasi PENDING → ditolak 403 | `19-org3-blocked.png` |
| N4 | Kode referensi duplikat → 409 | `20-dup-ref-err.png` |
| N5 | Total alokasi melebihi nominal donasi → 422 | `24-alloc-err.png` |
| N6 | Judul kampanye terlalu pendek → 422 inline | `30-validation-err.png` |
| N7 | Sesi kedaluwarsa → gerbang 401 + tautan login | `26-session-gate.png` |

Negative case lain (donasi ke kampanye CLOSED/DRAFT → 422, verifikasi ganda
→ 409, approve dua kali → 409) diverifikasi lewat test suite backend
(90/90 hijau) — lihat tabel di bawah.

## 3. Konsistensi Dashboard §7.3

| Bukti | Skenario | Screenshot |
|---|---|---|
| K1 | KPI "Total Dana Terverifikasi" sama dengan `/api/dashboard/summary` | `21-dashboard-consistency.png` |
| K2 | Pagination lintas halaman (audit, halaman 2 dari 2) | `22-pagination-p2.png` |
| K3 | Isu trending terisi (data internal 7 hari) | `23-trending.png` |

## 4. Test Suite Otomatis (backend)

`cd backend && npm test` — 90 test, 90 lulus (0 gagal):

| Suite | Jumlah | Cakupan |
|---|---|---|
| auth | 10 | login/register/logout/me + gerbang 401/403 |
| organizations | 13 | pendaftaran organisasi + verifikasi admin |
| audit | 8 | log aktivitas + filter |
| campaigns | 20 | state machine penuh + kepemilikan + legalitas transisi |
| content | 15 | isu/berita + M2M + filter |
| donations | 24 | transaksi bintang, rollback alokasi, seam frontend |
| smoke | 5 | rute terpasang + kontrak respons |

Kontribusi per anggota sesuai matriks Rencana Kerja: skenario auth (A),
skenario kampanye (B), skenario donasi (C), screenshot UI (D — kumpulan
di dokumen ini).
