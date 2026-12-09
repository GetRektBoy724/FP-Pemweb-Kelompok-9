import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import FormField, { inputClass } from "../components/FormField";
import { ErrorBanner } from "../components/StateViews";

// Akun demo hanya tampil di mode dev — jangan kirim kredensial seed
// (termasuk password admin) ke bundle produksi.
const DEMO_ACCOUNTS = import.meta.env.DEV
  ? [
      { label: "Admin", email: "admin@ruangaksi.test", password: "admin123" },
      { label: "Org 1 (VERIFIED)", email: "org1@ruangaksi.test", password: "org123" },
      { label: "Org 3 (PENDING - uji 403)", email: "org3@ruangaksi.test", password: "org123" },
      { label: "Donatur 1", email: "donatur1@ruangaksi.test", password: "donatur123" },
    ]
  : [];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const user = await login({ email, password });
      if (user?.role === "ADMIN") navigate("/admin");
      else if (user?.role === "ORGANIZATION") navigate("/organization");
      else navigate("/my-donations");
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-12 sm:px-8 lg:grid lg:grid-cols-[1fr_0.85fr]">
      <div className="rounded-3xl border border-paper-border bg-white p-6 shadow-sm sm:p-8">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
          Akses Akun RuangAksi
        </p>
        <h1 className="mt-2 font-serif text-3xl font-extrabold text-ink">Masuk</h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Gunakan akun Donatur, Organisasi, atau Admin. Validasi dilakukan langsung oleh backend.
        </p>

        <ErrorBanner error={error} className="mt-5" />

        <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
          <FormField
            label="Email"
            htmlFor="login-email"
            error={error?.errors?.email}
            requiredMark
          >
            <input
              id="login-email"
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@contoh.com"
              className={inputClass(Boolean(error?.errors?.email))}
            />
          </FormField>

          <FormField
            label="Password"
            htmlFor="login-password"
            error={error?.errors?.password}
            requiredMark
          >
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className={inputClass(Boolean(error?.errors?.password))}
            />
          </FormField>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-burgundy px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-burgundy-light disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Memeriksa kredensial..." : "Masuk ke RuangAksi"}
          </button>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-paper-border pt-4 text-xs text-ink-muted">
          <span>Belum punya akun donatur?</span>
          <Link to="/register" className="font-extrabold text-burgundy hover:underline">
            Daftar Donatur Baru →
          </Link>
        </div>
      </div>

      <aside className="rounded-3xl border border-paper-border bg-paper-soft p-6">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
          Akun Demo Seed
        </p>
        <h2 className="mt-1 font-serif text-xl font-bold text-ink">
          Isi Cepat untuk Pengujian
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
          Klik salah satu akun seed di bawah untuk mengisi form login (termasuk skenario negatif{" "}
          <strong>Org 3 PENDING</strong> yang akan ditolak 403 oleh backend).
        </p>

        <div className="mt-4 space-y-2.5">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => {
                setEmail(acc.email);
                setPassword(acc.password);
                setError(null);
              }}
              className="w-full rounded-xl border border-paper-border bg-white p-3 text-left transition hover:border-burgundy"
            >
              <p className="text-xs font-extrabold text-burgundy">{acc.label}</p>
              <p className="mt-0.5 text-xs text-ink">{acc.email}</p>
              <p className="text-[11px] text-ink-muted">Password: {acc.password}</p>
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}
