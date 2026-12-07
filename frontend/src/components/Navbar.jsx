import { Link, NavLink } from "react-router-dom";

const navItems = [
  ["Beranda", "/"],
  ["Isu", "/issues"],
  ["Berita", "/news"],
  ["Donasi", "/campaigns"],
];

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-neutral-200 bg-white/95 shadow-sm backdrop-blur">
      <nav className="mx-auto flex max-w-7xl items-center justify-between gap-5 px-5 py-4 sm:px-8">
        <Link to="/" className="flex items-center gap-2 text-2xl font-black tracking-tight text-neutral-950">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-600 text-lg text-white">R</span>
          Ruang<span className="text-red-600">Aksi</span>
        </Link>

        <div className="hidden items-center gap-7 text-sm font-semibold text-neutral-600 md:flex">
          {navItems.map(([label, to]) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `transition hover:text-red-600 ${isActive ? "font-bold text-red-600" : ""}`
              }
            >
              {label}
            </NavLink>
          ))}
        </div>

        <Link
          to="/login"
          className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-red-700"
        >
          Masuk
        </Link>
      </nav>
    </header>
  );
}
