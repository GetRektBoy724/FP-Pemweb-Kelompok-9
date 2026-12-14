import { Link, useLocation } from "react-router-dom";

export default function NotFound() {
  const location = useLocation();
  return (
    <div className="flex min-h-[65vh] flex-col items-center justify-center px-5 py-16 text-center">
      <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-burgundy">Kesalahan 404</p>
      <p className="mt-3 font-serif text-7xl font-extrabold text-burgundy" aria-hidden="true">404</p>
      <h1 className="mt-4 font-serif text-2xl font-extrabold text-ink sm:text-3xl">Halaman tidak ditemukan</h1>
      <p className="mt-2 max-w-lg text-sm leading-6 text-ink-muted">
        Maaf, halaman yang kamu cari tidak tersedia atau alamatnya sudah berubah.
      </p>
      <p className="mt-2 max-w-full break-all rounded-lg bg-paper-soft px-3 py-2 font-mono text-xs text-ink-muted">
        {location.pathname}
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-burgundy px-5 py-3 text-sm font-bold text-white transition hover:bg-burgundy-light"
      >
        Kembali ke Beranda
      </Link>
    </div>
  );
}
