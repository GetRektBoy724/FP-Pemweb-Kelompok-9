import { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";
import {
  api,
  CATEGORY_LABELS,
  ensureArray,
  formatDate,
  formatRupiah,
  safeExternalHref,
} from "../lib/api";

export default function CampaignDetail() {
  const { id } = useParams();
  const [campaign, setCampaign] = useState(null);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [campRes, repRes] = await Promise.allSettled([
        api(`/campaigns/${encodeURIComponent(id)}`),
        api(`/campaigns/${encodeURIComponent(id)}/reports`),
      ]);

      if (campRes.status === "fulfilled") {
        const c = campRes.value.data ?? null;
        setCampaign(c);
        const inlineReports = ensureArray(c?.reports);
        if (repRes.status === "fulfilled" && Array.isArray(repRes.value.data)) {
          setReports(repRes.value.data);
        } else {
          setReports(inlineReports);
        }
      } else {
        setError(campRes.reason);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8">
        <LoadingState message="Memuat detail kampanye..." />
      </div>
    );
  }

  // error.stale = request lama yang di-abort (race GET) — bukan error nyata;
  // hanya ErrorBanner yang mengabaikannya, gerbang ini juga harus.
  if ((error && !error.stale) || (!campaign && !loading)) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-12 sm:px-8">
        <ErrorBanner
          error={error ?? { message: "Kampanye tidak ditemukan", status: 404 }}
          onRetry={fetchDetail}
        />
        <Link to="/campaigns" className="inline-block text-sm font-bold text-burgundy hover:underline">
          ← Kembali ke Donation Hub
        </Link>
      </div>
    );
  }

  const raised = Number(campaign.raisedAmount ?? 0);
  const target = Math.max(1, Number(campaign.targetAmount ?? 1));
  const pct = Math.min(100, Math.round((raised / target) * 100));
  const canDonate = campaign.status === "PUBLISHED";
  const totalDisbursed = reports.reduce((s, r) => s + Number(r.amount ?? 0), 0);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-8">
      <Link to="/campaigns" className="inline-block text-xs font-bold text-burgundy hover:underline">
        ← Kembali ke Katalog Kampanye
      </Link>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        {/* Main info */}
        <div className="space-y-6 rounded-3xl border border-paper-border bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-paper-border bg-paper-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-burgundy">
              {CATEGORY_LABELS[campaign.category] ?? campaign.category}
            </span>
            <StatusBadge status={campaign.status} />
            {campaign.issue ? (
              <Link
                to={`/issues/${campaign.issue.slug ?? campaign.issue.id}`}
                className="rounded-full border border-paper-border bg-white px-3 py-1 text-xs font-semibold text-ink-muted hover:border-burgundy hover:text-burgundy"
              >
                Isu: {campaign.issue.title}
              </Link>
            ) : null}
          </div>

          <h1 className="font-serif text-3xl font-extrabold leading-tight text-ink sm:text-4xl">
            {campaign.title}
          </h1>

          {/* Organizer Card */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-paper-border bg-paper-soft/70 p-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Penyelenggara
              </p>
              <p className="font-serif text-lg font-bold text-ink">
                {campaign.organization?.name ?? "—"}
              </p>
              {campaign.organization?.description ? (
                <p className="mt-0.5 text-xs text-ink-muted">{campaign.organization.description}</p>
              ) : null}
            </div>
            {campaign.organization?.verificationStatus ? (
              <StatusBadge status={campaign.organization.verificationStatus} />
            ) : null}
          </div>

          {campaign.rejectionReason ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              <p className="text-xs font-bold uppercase tracking-wider">Catatan Penolakan Admin</p>
              <p className="mt-1">{campaign.rejectionReason}</p>
            </div>
          ) : null}

          <div>
            <h2 className="font-serif text-xl font-bold text-ink">
              Tujuan, Penerima Manfaat & Rincian Penggunaan Dana
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-muted">
              {campaign.description}
            </p>
          </div>
        </div>

        {/* Funding Sidebar */}
        <aside className="space-y-4">
          <div className="rounded-3xl border border-paper-border bg-white p-6 shadow-sm">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-burgundy">
              Progres Dana Terverifikasi
            </p>
            <p className="mt-2 font-serif text-3xl font-extrabold text-ink">
              {formatRupiah(raised)}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Terkumpul dari target <strong>{formatRupiah(target)}</strong> ({pct}%)
            </p>

            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-paper-soft">
              <div
                className="h-full rounded-full bg-burgundy transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-paper-border pt-4 text-xs">
              <div>
                <p className="text-ink-muted">Donasi Verified</p>
                <p className="mt-0.5 font-bold text-ink">{campaign.donationCount ?? 0} transaksi</p>
              </div>
              <div>
                <p className="text-ink-muted">Periode</p>
                <p className="mt-0.5 font-bold text-ink">
                  {formatDate(campaign.startAt)} – {formatDate(campaign.endAt)}
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              {canDonate ? (
                <Link
                  to={`/campaigns/${campaign.id}/donate`}
                  className="block w-full rounded-xl bg-burgundy px-5 py-3 text-center text-sm font-bold text-white shadow-sm transition hover:bg-burgundy-light"
                >
                  Donasi ke Kampanye Ini →
                </Link>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center text-xs font-semibold text-amber-900">
                  Kampanye berstatus <strong>{campaign.status}</strong> — tidak menerima donasi baru.
                  <Link
                    to={`/campaigns/${campaign.id}/donate`}
                    className="mt-1 block text-[11px] underline"
                  >
                    (Uji negative case via form donasi)
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-paper-border bg-paper-soft p-5 text-xs text-ink-muted">
            <p className="font-bold text-ink">Catatan Transparansi</p>
            <p className="mt-1 leading-relaxed">
              Dana terverifikasi (<strong>{formatRupiah(raised)}</strong>) dan dana tersalurkan (
              <strong>{formatRupiah(totalDisbursed)}</strong>) dicatat terpisah.
            </p>
          </div>
        </aside>
      </div>

      {/* Disbursement Reports */}
      <section className="rounded-3xl border border-paper-border bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
              Pilar 03 • IMPACT
            </p>
            <h2 className="mt-1 font-serif text-2xl font-bold text-ink">
              Laporan Penyaluran Dana ({reports.length})
            </h2>
          </div>
          <p className="text-sm font-bold text-burgundy">
            Total Disalurkan: {formatRupiah(totalDisbursed)}
          </p>
        </div>

        <div className="mt-5">
          {reports.length === 0 ? (
            <EmptyState
              title="Belum ada laporan penyaluran"
              description="Organisasi penyelenggara dapat menambahkan laporan penyaluran setelah dana disalurkan."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-paper-border text-left text-sm">
                <thead className="bg-paper-soft/70 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Tujuan Penggunaan</th>
                    <th className="px-4 py-3">Mitra / Penerima</th>
                    <th className="px-4 py-3">Nominal</th>
                    <th className="px-4 py-3">Bukti</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-paper-border/70">
                  {reports.map((rep) => (
                    <tr key={rep.id}>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-muted">
                        {formatDate(rep.reportDate)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-ink">{rep.purpose}</td>
                      <td className="px-4 py-3 text-ink-muted">{rep.recipientOrPartner}</td>
                      <td className="px-4 py-3 font-bold text-burgundy">
                        {formatRupiah(rep.amount)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {rep.evidenceUrl ? (
                          <a
                            href={safeExternalHref(rep.evidenceUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-burgundy underline"
                          >
                            Lihat Bukti ↗
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
