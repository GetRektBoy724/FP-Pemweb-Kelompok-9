import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";
import { api, ensureArray, formatDateTime, formatRupiah } from "../lib/api";

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [pendingOrgs, setPendingOrgs] = useState([]);
  const [queueCampaigns, setQueueCampaigns] = useState([]);
  const [pendingDonations, setPendingDonations] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [sumRes, orgRes, campRes, donRes, auditRes] = await Promise.allSettled([
        api("/dashboard/summary"),
        api("/admin/organizations?status=PENDING&limit=5"),
        api("/campaigns?status=SUBMITTED,UNDER_REVIEW&limit=5"),
        api("/admin/donations?status=PROOF_SUBMITTED&limit=5"),
        api("/admin/audit?limit=6"),
      ]);

      if (sumRes.status === "fulfilled" && sumRes.value.data && !sumRes.value.data.message) {
        setSummary(sumRes.value.data);
      }
      if (orgRes.status === "fulfilled") setPendingOrgs(ensureArray(orgRes.value.data));
      if (campRes.status === "fulfilled") setQueueCampaigns(ensureArray(campRes.value.data));
      if (donRes.status === "fulfilled") setPendingDonations(ensureArray(donRes.value.data));
      if (auditRes.status === "fulfilled") setAuditLogs(ensureArray(auditRes.value.data));

      if (orgRes.status === "rejected" && auditRes.status === "rejected") {
        setError(orgRes.reason);
      }
      setLastUpdated(new Date());
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    const timer = setInterval(loadAll, 15000);
    return () => clearInterval(timer);
  }, [loadAll]);

  return (
    <div className="space-y-6">
      {/* Header + dashboard.jpeg */}
      <div className="grid gap-4 overflow-hidden rounded-3xl border border-paper-border bg-burgundy text-white shadow-md lg:grid-cols-[1.2fr_0.8fr]">
        <div className="flex flex-col justify-between p-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                Panel Kendali Admin
              </span>
              <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold text-emerald-200">
                ● Auto-refresh 15 detik
              </span>
            </div>
            <h1 className="mt-3 font-serif text-3xl font-extrabold">Dashboard Admin RuangAksi</h1>
            <p className="mt-1.5 text-xs leading-relaxed text-paper-soft/85">
              Pantau antrean verifikasi organisasi, moderasi kampanye, verifikasi bukti donasi transaksi multi-record, dan jejak audit.
            </p>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loadAll}
              className="rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-burgundy hover:bg-paper-soft"
            >
              ↻ Segarkan Data
            </button>
            {lastUpdated ? (
              <span className="text-xs text-paper-soft/75">
                Diperbarui: {lastUpdated.toLocaleTimeString("id-ID")}
              </span>
            ) : null}
          </div>
        </div>
        <div className="relative min-h-[160px]">
          <img
            src="/images/dashboard.jpeg"
            width={922}
            height={1152}
            alt="RuangAksi Daily News Dashboard"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          <span className="absolute bottom-3 left-3 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-bold text-amber-200">
            Monitoring & Audit Internal
          </span>
        </div>
      </div>

      <ErrorBanner error={error} onRetry={loadAll} />

      {loading ? (
        <LoadingState message="Memuat antrean moderasi admin..." />
      ) : (
        <>
          {/* Queue KPI cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              to="/admin/organizations"
              className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm transition hover:border-burgundy"
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Organisasi PENDING
              </p>
              <p className="mt-2 font-serif text-3xl font-extrabold text-burgundy">
                {summary?.pendingOrganizations ?? pendingOrgs.length}
              </p>
              <p className="mt-1 text-xs font-semibold text-burgundy">Buka antrean →</p>
            </Link>

            <Link
              to="/admin/campaigns"
              className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm transition hover:border-burgundy"
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Kampanye Menunggu Review
              </p>
              <p className="mt-2 font-serif text-3xl font-extrabold text-ink">
                {summary?.pendingCampaigns ?? queueCampaigns.length}
              </p>
              <p className="mt-1 text-xs font-semibold text-burgundy">Moderasi kampanye →</p>
            </Link>

            <Link
              to="/admin/donations"
              className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm transition hover:border-burgundy"
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Bukti Donasi PROOF_SUBMITTED
              </p>
              <p className="mt-2 font-serif text-3xl font-extrabold text-ink">
                {summary?.pendingDonations ?? pendingDonations.length}
              </p>
              <p className="mt-1 text-xs font-semibold text-burgundy">Verifikasi donasi →</p>
            </Link>

            <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Total Dana VERIFIED
              </p>
              <p className="mt-2 font-serif text-2xl font-extrabold text-emerald-800">
                {formatRupiah(summary?.totalVerifiedDonations ?? 0)}
              </p>
              <p className="mt-1 text-xs text-ink-muted">Dihitung dari SUM(amount)</p>
            </div>
          </div>

          {/* Queues preview */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg font-bold text-ink">
                  Antrean Organisasi PENDING
                </h2>
                <Link to="/admin/organizations" className="text-xs font-bold text-burgundy hover:underline">
                  Kelola semua →
                </Link>
              </div>
              <div className="mt-3 space-y-2.5">
                {pendingOrgs.length === 0 ? (
                  <EmptyState title="Antrean kosong" description="Tidak ada organisasi menunggu verifikasi." />
                ) : (
                  pendingOrgs.map((org) => (
                    <div
                      key={org.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-paper-border bg-paper-soft/50 p-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-ink">{org.name}</p>
                        <p className="text-ink-muted">Owner: {org.owner?.email ?? "—"}</p>
                      </div>
                      <StatusBadge status={org.verificationStatus} />
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg font-bold text-ink">
                  Antrean Moderasi Kampanye
                </h2>
                <Link to="/admin/campaigns" className="text-xs font-bold text-burgundy hover:underline">
                  Kelola semua →
                </Link>
              </div>
              <div className="mt-3 space-y-2.5">
                {queueCampaigns.length === 0 ? (
                  <EmptyState
                    title="Antrean kampanye kosong"
                    description="Tidak ada kampanye berstatus SUBMITTED atau UNDER_REVIEW."
                  />
                ) : (
                  queueCampaigns.map((camp) => (
                    <div
                      key={camp.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-paper-border bg-paper-soft/50 p-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-ink">{camp.title}</p>
                        <p className="text-ink-muted">
                          {camp.organization?.name} • Target {formatRupiah(camp.targetAmount)}
                        </p>
                      </div>
                      <StatusBadge status={camp.status} />
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Audit log preview */}
          <section className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-ink">Jejak Audit Terbaru</h2>
              <Link to="/admin/audit" className="text-xs font-bold text-burgundy hover:underline">
                Buka Audit Log lengkap →
              </Link>
            </div>
            <div className="mt-3 overflow-x-auto">
              {auditLogs.length === 0 ? (
                <EmptyState title="Belum ada audit log" description="Aktivitas admin & sistem akan tercatat di sini." />
              ) : (
                <table className="min-w-full divide-y divide-paper-border text-left text-xs">
                  <thead className="bg-paper-soft/70 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                    <tr>
                      <th className="px-3 py-2.5">Waktu</th>
                      <th className="px-3 py-2.5">Aktor</th>
                      <th className="px-3 py-2.5">Aksi</th>
                      <th className="px-3 py-2.5">Entitas</th>
                      <th className="px-3 py-2.5">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-paper-border/70">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-3 py-2.5 whitespace-nowrap text-ink-muted">
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-ink">
                          {log.actor?.name ?? log.actorId}
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status="AUDIT" label={log.action} />
                        </td>
                        <td className="px-3 py-2.5 text-ink-muted">{log.entityType}</td>
                        <td className="px-3 py-2.5 text-ink">{log.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
