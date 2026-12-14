import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const navItems = [
  { label: "Isu Sosial", to: "/issues" },
  { label: "Berita Terkini", to: "/news" },
  { label: "Kampanye Donasi", to: "/campaigns" },
  { label: "Dashboard Transparansi", to: "/dashboard" },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate("/");
  };

  const portalLink =
    user?.role === "ADMIN"
      ? { label: "Panel Admin", to: "/admin" }
      : user?.role === "ORGANIZATION"
      ? { label: "Portal Organisasi", to: "/organization" }
      : user?.role === "DONOR"
      ? { label: "Donasi Saya", to: "/my-donations" }
      : null;

  return (
    <header className="sticky top-0 z-40 border-b border-paper-border bg-paper/95 backdrop-blur">
      <nav aria-label="Navigasi utama" className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-burgundy font-serif text-lg font-bold text-white shadow-sm">
            R
          </span>
          <div className="leading-tight">
            <span className="font-serif text-xl font-extrabold tracking-tight text-ink">
              Ruang<span className="text-burgundy">Aksi</span>
            </span>
          </div>
        </Link>

        <div className="hidden items-center gap-6 text-sm font-semibold text-ink-muted lg:flex">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `transition hover:text-burgundy ${
                  isActive ? "font-bold text-burgundy underline decoration-2 underline-offset-8" : ""
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-2.5 lg:flex">
          {user ? (
            <>
              {user.role === "DONOR" && (
                <Link
                  to="/register-organization"
                  className="rounded-xl border border-paper-border bg-white px-3.5 py-2 text-xs font-bold text-ink transition hover:border-burgundy hover:text-burgundy"
                >
                  Daftar Organisasi
                </Link>
              )}
              {portalLink ? (
                <Link
                  to={portalLink.to}
                  className="rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-burgundy-light"
                >
                  {portalLink.label}
                </Link>
              ) : null}
              <div className="flex items-center gap-2 rounded-xl border border-paper-border bg-paper-soft px-3 py-1.5 text-xs">
                <span className="max-w-[120px] truncate font-bold text-ink">{user.name}</span>
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-burgundy">
                  {user.role}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="ml-1 font-bold text-red-700 hover:underline"
                >
                  Keluar
                </button>
              </div>
            </>
          ) : (
            <>
              <Link
                to="/register-organization"
                className="rounded-xl border border-paper-border bg-white px-3.5 py-2 text-xs font-bold text-ink transition hover:border-burgundy hover:text-burgundy"
              >
                Daftar Organisasi
              </Link>
              <Link
                to="/login"
                className="rounded-xl border border-paper-border bg-paper-soft px-3.5 py-2 text-xs font-bold text-ink transition hover:bg-paper-border/50"
              >
                Masuk
              </Link>
              <Link
                to="/campaigns"
                className="rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-burgundy-light"
              >
                Mulai Berdonasi
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Menu navigasi"
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
          className="rounded-xl border border-paper-border bg-white px-3 py-2 text-xs font-bold text-ink lg:hidden"
        >
          {mobileOpen ? "Tutup ✕" : "Menu ☰"}
        </button>
      </nav>

      <div id="mobile-navigation" hidden={!mobileOpen} className="border-t border-paper-border bg-white px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-2">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2 text-sm font-semibold ${
                    isActive ? "bg-paper-soft font-bold text-burgundy" : "text-ink-muted"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="my-2 border-t border-paper-border" />
            {user ? (
              <>
                <p className="px-3 text-xs text-ink-muted">
                  Masuk sebagai <strong className="text-ink">{user.name}</strong> ({user.role})
                </p>
                {portalLink ? (
                  <Link
                    to={portalLink.to}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl bg-burgundy px-3 py-2.5 text-center text-sm font-bold text-white"
                  >
                    {portalLink.label}
                  </Link>
                ) : null}
                {user.role === "DONOR" ? (
                  <Link
                    to="/register-organization"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl border border-paper-border px-3 py-2 text-center text-sm font-bold text-ink"
                  >
                    Daftar Organisasi
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-bold text-red-700"
                >
                  Keluar
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-paper-border px-3 py-2 text-center text-sm font-bold text-ink"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-burgundy px-3 py-2 text-center text-sm font-bold text-white"
                >
                  Daftar
                </Link>
              </div>
            )}
          </div>
        </div>
    </header>
  );
}
