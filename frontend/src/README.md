# src — Struktur Frontend

React + Vite + React Router + Tailwind CSS. Entry: `main.jsx`.

| Folder | Isi | Pemilik |
|---|---|---|
| `lib/` | `api.js` (helper fetch — ada), konstanta status | D |
| `components/` | Komponen reusable: DataTable (search/filter/sort/pagination), StatusBadge, FormField, Loading/Empty/Error | D |
| `pages/` | Satu komponen per halaman (lihat rute di `main.jsx`) | D + pemilik domain backend |
| `layouts/` | Layout publik / donatur / organisasi / admin | D |

Konvensi (spesifikasi §6.4):
- Setiap list: tampilkan state memuat, kosong, dan error.
- Error API (400/401/403/409/422) tampil jelas; validasi field inline dari `err.errors`.
- Tombol submit disabled selama request berjalan.
- Dropdown diisi dari endpoint backend (jangan hardcode opsi).
- Dashboard auto-refresh (polling ~15 detik).
