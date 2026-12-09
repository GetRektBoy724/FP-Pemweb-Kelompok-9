import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="border-t border-burgundy-light/30 bg-burgundy-dark text-paper-soft">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-8 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 font-serif text-lg font-bold text-white">
              R
            </span>
            <div>
              <p className="font-serif text-lg font-bold text-white">
                RuangAksi — Platform Transparansi dan Donasi Indonesia
              </p>
              <p className="text-[11px] font-bold tracking-[0.2em] text-amber-200/80 uppercase">
                INFORM • SUPPORT • IMPACT
              </p>
            </div>
          </div>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-paper-soft/80">
            Menghubungkan informasi isu sosial terkurasi, kampanye dari organisasi terverifikasi,
            simulasi donasi dengan audit transaksi basis data, serta laporan penyaluran yang terbuka untuk publik.
          </p>
          <p className="mt-4 text-xs text-paper-soft/60">
            Final Project Pemrograman Web (ET234305) • Departemen Teknologi Informasi ITS • Kelompok 9
          </p>
        </div>

        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-amber-200/90">
            Direktori Situs
          </p>
          <ul className="mt-3 space-y-2 text-sm text-paper-soft/80">
            <li>
              <Link to="/issues" className="hover:text-white hover:underline">
                Isu Sosial
              </Link>
            </li>
            <li>
              <Link to="/news" className="hover:text-white hover:underline">
                Berita Terkini
              </Link>
            </li>
            <li>
              <Link to="/campaigns" className="hover:text-white hover:underline">
                Kampanye Donasi
              </Link>
            </li>
            <li>
              <Link to="/dashboard" className="hover:text-white hover:underline">
                Dashboard Transparansi
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-amber-200/90">
            Prinsip Transparansi
          </p>
          <div className="mt-3 space-y-2 text-xs text-paper-soft/80">
            <p>Pembayaran disimulasikan dengan verifikasi admin & audit log transaksi.</p>
            <blockquote className="mt-3 rounded-xl border border-white/15 bg-white/5 p-3 font-serif italic text-paper-soft">
              “Karena setiap rupiah adalah amanah, setiap aksi adalah perubahan.”
            </blockquote>
          </div>
        </div>
      </div>
    </footer>
  );
}
