import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";
import { api, ensureArray, formatDate, formatRupiah } from "../lib/api";

export default function OrgDashboard() {
  const { user } = useAuth();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api("/campaigns?mine=true&limit=20&sort=newest");
      setCampaigns(ensureArray(res.data));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const org = user?.organization;
  const totalRaised = campaigns.reduce((s, c) => s + Number(c.raisedAmount ?? 0), 0);
  const publishedCount = campaigns.filter((c) => c.status === "PUBLISHED").length;
  const reviewCount = campaigns.filter((c) =>
    ["SUBMITTED", "UNDER_REVIEW"].includes(c.status)
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
            Portal Organisasi
          </p>
          <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink">
            {org?.name ?? "Dashboard Organisasi"}
          </h1>
        </div>
        <div className="flex gap-2">
          <Link
            to="/organization/campaigns"
            className="rounded-xl bg-burgundy px-4 py-2.5 text-xs font-bold text-white hover:bg-burgundy-light"
          >
            Kelola Kampanye →
          </Link>
          <Link
            to="/organization/reports"
            className="rounded-xl border border-paper-border bg-white px-4 py-2.5 text-xs font-bold text-ink hover:border-burgundy"
          >
            Laporan Penyaluran
          </Link>
        </div>
      </div>

      {org ? (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
            org.verificationStatus === "VERIFIED"
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : org.verificationStatus === "REJECTED"
              ? "border-red-200 bg-red-50 text-red-950"
              : "border-amber-200 bg-amber-50 text-amber-950"
          }`}
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wider">Status Verifikasi Organisasi</p>
            <p className="mt-0.5 text-sm">
              {org.verificationStatus === "VERIFIED"
                ? "Organisasi terverifikasi — Anda dapat mengajukan kampanye untuk dipublikasikan."
                : "Hanya organisasi VERIFIED yang dapat mengajukan kampanye ke publik (aturan R2)."}
            </p>
          </div>
          <StatusBadge status={org.verificationStatus} />
        </div>
      ) : null}

      {/* Visual Bulletin with dashboard.jpeg */}
      <div className="grid gap-4 overflow-hidden rounded-2xl border border-paper-border bg-white shadow-sm md:grid-cols-[1.2fr_0.8fr]">
        <div className="grid grid-cols-3 gap-3 p-5">
          <div className="rounded-xl border border-paper-border bg-paper-soft/60 p-3.5">
            <p className="text-[10px] font-bold uppercase text-ink-muted">Total Kampanye</p>
            <p className="mt-1 font-serif text-2xl font-extrabold text-ink">{campaigns.length}</p>
          </div>
          <div className="rounded-xl border border-paper-border bg-paper-soft/60 p-3.5">
            <p className="text-[10px] font-bold uppercase text-ink-muted">Aktif / Review</p>
            <p className="mt-1 font-serif text-2xl font-extrabold text-burgundy">
              {publishedCount} / {reviewCount}
            </p>
          </div>
          <div className="rounded-xl border border-paper-border bg-paper-soft/60 p-3.5">
            <p className="text-[10px] font-bold uppercase text-ink-muted">Dana Terkumpul</p>
            <p className="mt-1 font-serif text-lg font-extrabold text-ink">
              {formatRupiah(totalRaised)}
            </p>
          </div>
          <div className="col-span-3 rounded-xl border border-paper-border bg-white p-3 text-xs text-ink-muted">
            Alur State Machine: <strong>DRAFT → SUBMITTED → UNDER_REVIEW → PUBLISHED → CLOSED</strong>.
            Kampanye <strong>REJECTED</strong> dapat diperbaiki dan diajukan ulang.
          </div>
        </div>
        <div className="relative min-h-[160px]">
          <img
            src="/images/dashboard.jpeg"
            width={922}
            height={1152}
            alt="Buletin Transparansi RuangAksi"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          <span className="absolute bottom-3 left-3 rounded-lg bg-black/70 px-2.5 py-1 text-[11px] font-bold text-amber-200">
            Transparansi Organisasi
          </span>
        </div>
      </div>

      <ErrorBanner error={error} onRetry={loadData} />

      {loading ? (
        <LoadingState />
      ) : campaigns.length === 0 ? (
        <EmptyState
          title="Belum ada kampanye milik organisasi"
          description="Mulai buat draft kampanye pertama Anda di halaman Kelola Kampanye."
          action={
            <Link
              to="/organization/campaigns"
              className="rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white"
            >
              Buat Draft Kampanye
            </Link>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-paper-border bg-white shadow-sm">
          <table className="min-w-full divide-y divide-paper-border text-left text-sm">
            <thead className="bg-paper-soft/80 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3">Judul Kampanye</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Dana Terkumpul</th>
                <th className="px-4 py-3">Periode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-border/70">
              {campaigns.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-semibold text-ink">
                    <Link to={`/campaigns/${c.id}`} className="hover:text-burgundy hover:underline">
                      {c.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-4 py-3 font-bold text-burgundy">
                    {formatRupiah(c.raisedAmount ?? 0)} / {formatRupiah(c.targetAmount)}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {formatDate(c.startAt)} – {formatDate(c.endAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
