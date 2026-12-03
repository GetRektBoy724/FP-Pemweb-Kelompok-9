import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./index.css";

const Placeholder = ({ title, owner }) => (
  <main className="mx-auto max-w-4xl p-8">
    <h1 className="text-2xl font-bold text-slate-800">{title}</h1>
    <p className="mt-2 text-slate-500">
      Halaman placeholder — implementasi oleh {owner}. Lihat docs/Rencana Kerja.
    </p>
  </main>
);

const Home = () => (
  <main className="mx-auto max-w-4xl p-8">
    <h1 className="text-3xl font-bold text-blue-700">RuangAksi</h1>
    <p className="mt-2 text-slate-600">
      INFORM • SUPPORT — IMPACT. Frontend skeleton siap; backend API stub
      terpasang di <code className="rounded bg-slate-100 px-1">/api/health</code>.
    </p>
  </main>
);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Placeholder title="Login" owner="Anggota A + D" />} />
        <Route path="/register" element={<Placeholder title="Registrasi Donatur" owner="Anggota A + D" />} />
        <Route path="/issues" element={<Placeholder title="Daftar Isu" owner="Anggota B + D" />} />
        <Route path="/issues/:id" element={<Placeholder title="Detail Isu" owner="Anggota B + D" />} />
        <Route path="/news" element={<Placeholder title="Daftar Berita" owner="Anggota B + D" />} />
        <Route path="/campaigns" element={<Placeholder title="Donation Hub" owner="Anggota B + D" />} />
        <Route path="/campaigns/:id" element={<Placeholder title="Detail Kampanye" owner="Anggota B + D" />} />
        <Route path="/campaigns/:id/donate" element={<Placeholder title="Form Donasi" owner="Anggota C + D" />} />
        <Route path="/my-donations" element={<Placeholder title="Riwayat Donasi" owner="Anggota C + D" />} />
        <Route path="/organization" element={<Placeholder title="Dashboard Organisasi" owner="Anggota A + D" />} />
        <Route path="/admin" element={<Placeholder title="Dashboard Admin" owner="Anggota C + D" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
