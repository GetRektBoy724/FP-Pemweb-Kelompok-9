import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import FormField, { inputClass } from "../components/FormField";
import { ErrorBanner, LoadingState, SuccessBanner } from "../components/StateViews";
import StatusBadge from "../components/StatusBadge";
import { api } from "../lib/api";

export default function RegisterOrganization() {
  const { user, loading, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [documentUrl, setDocumentUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <LoadingState />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-3xl border border-paper-border bg-white p-8 text-center shadow-sm">
          <h1 className="font-serif text-2xl font-bold text-ink">Login Diperlukan</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Untuk mendaftarkan organisasi, silakan masuk terlebih dahulu menggunakan akun Donatur.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/login" className="rounded-xl bg-burgundy px-5 py-2.5 text-sm font-bold text-white">
              Masuk
            </Link>
            <Link to="/register" className="rounded-xl border border-paper-border px-5 py-2.5 text-sm font-bold text-ink">
              Daftar Akun Baru
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess("");
    try {
      const payload = {
        name,
        description,
        ...(documentUrl.trim() !== "" ? { documentUrl } : {}),
      };
      await api("/organizations/register", { method: "POST", body: payload });
      await refreshUser();
      setSuccess("Organisasi berhasil didaftarkan (PENDING) dan menunggu verifikasi admin.");
      setTimeout(() => navigate("/organization"), 1400);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-8">
      <div className="rounded-3xl border border-paper-border bg-white p-6 shadow-sm sm:p-8">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
          Onboarding Penyelenggara
        </p>
        <h1 className="mt-2 font-serif text-3xl font-extrabold text-ink">Daftarkan Organisasi</h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Pengajuan akan masuk ke antrean admin dengan status <strong>PENDING</strong> hingga diverifikasi.
        </p>

        {user.organization ? (
          <div className="mt-6 rounded-2xl border border-paper-border bg-paper-soft p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-serif text-lg font-bold text-ink">{user.organization.name}</p>
              <StatusBadge status={user.organization.verificationStatus} />
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              Akun ini sudah memiliki organisasi terdaftar. Anda dapat memantau status dan mengelola kampanye di Portal Organisasi.
            </p>
            <Link
              to="/organization"
              className="mt-4 inline-block rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white"
            >
              Buka Portal Organisasi →
            </Link>
          </div>
        ) : null}

        <ErrorBanner error={error} className="mt-5" />
        <SuccessBanner message={success} className="mt-5" />

        <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
          <FormField
            label="Nama Organisasi / Komunitas"
            htmlFor="org-name"
            error={error?.errors?.name}
            requiredMark
          >
            <input
              id="org-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Yayasan Peduli Hutan"
              className={inputClass(Boolean(error?.errors?.name))}
            />
          </FormField>

          <FormField
            label="Deskripsi & Profil Organisasi"
            htmlFor="org-desc"
            error={error?.errors?.description}
            hint="Jelaskan misi sosial, cakupan kegiatan, dan penanggung jawab (minimal 10 karakter)."
            requiredMark
          >
            <textarea
              id="org-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Profil singkat organisasi..."
              className={inputClass(Boolean(error?.errors?.description))}
            />
          </FormField>

          <FormField
            label="URL Dokumen Legalitas / Profil (Opsional)"
            htmlFor="org-doc"
            error={error?.errors?.documentUrl}
            hint="Jika diisi, harus diawali https:// (divalidasi backend untuk keamanan XSS)."
          >
            <input
              id="org-doc"
              type="text"
              value={documentUrl}
              onChange={(e) => setDocumentUrl(e.target.value)}
              placeholder="https://contoh.org/dokumen-legalitas.pdf"
              className={inputClass(Boolean(error?.errors?.documentUrl))}
            />
          </FormField>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-burgundy px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-burgundy-light disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Mengirim pendaftaran..." : "Ajukan Pendaftaran Organisasi"}
          </button>
        </form>
      </div>
    </div>
  );
}
