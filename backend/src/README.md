# src — Struktur Backend

| Folder | Isi | Pemilik utama |
|---|---|---|
| `middleware/` | `errorHandler.js` (ada), `auth.js` (session + requireRole — todo A) | A |
| `routes/` | Satu router per domain — lihat `routes/README.md` | A/B/C per domain |
| `services/` | Logika bisnis + transaksi (dipanggil dari routes) | B (campaign), C (donation) |
| `validators/` | Skema Zod per domain (dipakai via helper `validate`) | masing-masing |
| `lib/` | `prisma.js` (client), `response.js` (helper `{ data, meta }` + pagination) | C |

Alur request: `index.js` → middleware → `routes/*.js` → (validasi Zod) → `services/*.js` → Prisma → respons.
