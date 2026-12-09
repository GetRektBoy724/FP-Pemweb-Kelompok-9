import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import FormField, { inputClass } from "../components/FormField";
import { ErrorBanner, SuccessBanner } from "../components/StateViews";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess("");
    try {
      await register({ name, email, password });
      setSuccess("Akun donatur berhasil dibuat (ACTIVE). Mengarahkan ke halaman login...");
      setTimeout(() => navigate("/login"), 1200);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-8">
      <div className="rounded-3xl border border-paper-border bg-white p-6 shadow-sm sm:p-8">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
          Registrasi Publik
        </p>
        <h1 className="mt-2 font-serif text-3xl font-extrabold text-ink">Daftar sebagai Donatur</h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Akun donatur langsung aktif untuk berdonasi dan mendaftarkan organisasi.
        </p>

        <ErrorBanner error={error} className="mt-5" />
        <SuccessBanner message={success} className="mt-5" />

        <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
          <FormField label="Nama Lengkap" htmlFor="reg-name" error={error?.errors?.name} requiredMark>
            <input
              id="reg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Minimal 2 karakter"
              className={inputClass(Boolean(error?.errors?.name))}
            />
          </FormField>

          <FormField label="Email" htmlFor="reg-email" error={error?.errors?.email} requiredMark>
            <input
              id="reg-email"
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="donatur@contoh.com"
              className={inputClass(Boolean(error?.errors?.email))}
            />
          </FormField>

          <FormField
            label="Password"
            htmlFor="reg-password"
            error={error?.errors?.password}
            hint="Minimal 8 karakter (divalidasi di backend)"
            requiredMark
          >
            <input
              id="reg-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={inputClass(Boolean(error?.errors?.password))}
            />
          </FormField>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-burgundy px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-burgundy-light disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Mendaftarkan akun..." : "Buat Akun Donatur"}
          </button>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-paper-border pt-4 text-xs text-ink-muted">
          <span>Sudah memiliki akun?</span>
          <Link to="/login" className="font-extrabold text-burgundy hover:underline">
            Masuk di sini →
          </Link>
        </div>
      </div>
    </div>
  );
}
