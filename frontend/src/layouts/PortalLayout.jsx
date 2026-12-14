import { Link, NavLink, Outlet } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useAuth } from "../context/AuthContext";
import { LoadingState } from "../components/StateViews";
import StatusBadge from "../components/StatusBadge";

const PORTAL_MENUS = {
  DONOR: [
    { label: "Riwayat Donasi Saya", to: "/my-donations" },
    { label: "Jelajahi Kampanye", to: "/campaigns" },
    { label: "Daftar Organisasi", to: "/register-organization" },
  ],
  ORGANIZATION: [
    { label: "Dashboard Organisasi", to: "/organization", end: true },
    { label: "Kelola Kampanye", to: "/organization/campaigns" },
    { label: "Laporan Penyaluran", to: "/organization/reports" },
  ],
  ADMIN: [
    { label: "Dashboard Admin", to: "/admin", end: true },
    { label: "Verifikasi Organisasi", to: "/admin/organizations" },
    { label: "Moderasi Kampanye", to: "/admin/campaigns" },
    { label: "Verifikasi Donasi", to: "/admin/donations" },
    { label: "Kelola Isu & Berita", to: "/admin/content" },
    { label: "Audit Log", to: "/admin/audit" },
  ],
};

export default function PortalLayout({ allowedRoles = [], title = "Portal RuangAksi" }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-paper">
        <Navbar />
        <main id="main-content" tabIndex="-1" className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-8">
          <LoadingState message="Memeriksa sesi pengguna..." />
        </main>
        <Footer />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col bg-paper">
        <Navbar />
        <main id="main-content" tabIndex="-1" className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-16">
          <div className="w-full rounded-2xl border border-paper-border bg-white p-8 text-center shadow-sm">
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 border border-amber-200">
              HTTP 401 • Login Diperlukan
            </span>
            <h1 className="mt-4 font-serif text-2xl font-bold text-ink">Masuk untuk Melanjutkan</h1>
            <p className="mt-2 text-sm text-ink-muted">
              Halaman <strong>{title}</strong> memerlukan sesi login aktif.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to="/login"
                className="rounded-xl bg-burgundy px-5 py-2.5 text-sm font-bold text-white hover:bg-burgundy-light"
              >
                Masuk Sekarang
              </Link>
              <Link
                to="/"
                className="rounded-xl border border-paper-border px-5 py-2.5 text-sm font-bold text-ink hover:bg-paper-soft"
              >
                Ke Beranda
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return (
      <div className="flex min-h-screen flex-col bg-paper">
        <Navbar />
        <main id="main-content" tabIndex="-1" className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-16">
          <div className="w-full rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
            <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-800 border border-red-200">
              HTTP 403 • Akses Ditolak
            </span>
            <h1 className="mt-4 font-serif text-2xl font-bold text-ink">Peran Tidak Memiliki Akses</h1>
            <p className="mt-2 text-sm text-ink-muted">
              Anda masuk sebagai <strong>{user.role}</strong>, sedangkan halaman ini khusus untuk peran{" "}
              <strong>{allowedRoles.join(" / ")}</strong>.
            </p>
            {user.role === "DONOR" && allowedRoles.includes("ORGANIZATION") ? (
              <div className="mt-5 rounded-xl border border-paper-border bg-paper-soft p-4 text-xs text-ink-muted">
                Ingin mengajukan kampanye? Daftarkan akun Anda sebagai organisasi terlebih dahulu.
                <div className="mt-3">
                  <Link
                    to="/register-organization"
                    className="inline-block rounded-lg bg-burgundy px-4 py-2 font-bold text-white"
                  >
                    Daftar sebagai Organisasi
                  </Link>
                </div>
              </div>
            ) : null}
            <div className="mt-6">
              <Link
                to="/"
                className="inline-block rounded-xl border border-paper-border px-5 py-2.5 text-sm font-bold text-ink hover:bg-paper-soft"
              >
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const menu = PORTAL_MENUS[user.role] ?? [];

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <Navbar />
      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-8 sm:px-8 lg:grid-cols-[250px_1fr]">
        <aside className="space-y-4">
          <div className="rounded-2xl border border-paper-border bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Workspace Aktif
            </p>
            <p className="mt-1 font-serif text-lg font-bold text-ink">{user.name}</p>
            <p className="truncate text-xs text-ink-muted">{user.email}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <StatusBadge status={user.role} />
              {user.organization ? (
                <StatusBadge status={user.organization.verificationStatus} />
              ) : null}
            </div>
          </div>

          {menu.length > 0 ? (
            <nav className="rounded-2xl border border-paper-border bg-white p-2 shadow-sm">
              <p className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                {title}
              </p>
              <div className="space-y-1">
                {menu.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `block rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                        isActive
                          ? "bg-burgundy text-white shadow-sm"
                          : "text-ink-muted hover:bg-paper-soft hover:text-ink"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
            </nav>
          ) : null}
        </aside>

        <main id="main-content" tabIndex="-1" className="min-w-0 outline-none">
          <Outlet />
        </main>
      </div>
      <Footer />
    </div>
  );
}
