# src/routes — Endpoint API (Express Router)

Setiap domain satu file router, di-mount di `src/index.js`.
Kontrak lengkap: `docs/Final_Project_RuangAksi.docx` §5.

| File | Pemilik | Endpoint |
|---|---|---|
| `auth.js` | A | `/api/auth/register`, `/login`, `/logout`, `/api/me` |
| `organizations.js` | A | `/api/organizations/register`, `/api/admin/organizations/*` |
| `content.js` | B | `/api/issues/*`, `/api/news/*` |
| `campaigns.js` | B | `/api/campaigns` CRUD + `submit/review/approve/reject/close` + `reports` |
| `donations.js` | C | `/api/donations` + `proof/verify/reject`, `/api/my-donations`, `/api/admin/donations` |
| `dashboard.js` | C | `/api/dashboard/summary`, `/api/dashboard/trending` |
| `audit.js` | C | `/api/admin/audit` |

Konvensi:
- Respons sukses `{ data, meta? }`, error via `next(err)` — `errorHandler` yang format.
- List utama wajib: search (`q`), filter, sort, pagination (`page`, `limit`).
- Semua aksi tulis yang mengubah beberapa record dibungkus `prisma.$transaction`
  dan menulis `AuditLog` di transaksi yang sama (spesifikasi §3.2).
