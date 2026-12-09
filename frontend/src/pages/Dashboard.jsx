import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import StatusBadge from "../components/StatusBadge";
import { ErrorBanner, LoadingState, EmptyState } from "../components/StateViews";
import {
  api,
  ensureArray,
  formatDate,
  formatRupiah,
  CATEGORY_LABELS,
} from "../lib/api";

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [trending, setTrending] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [closedCampaigns, setClosedCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [sumRes, trendRes, pubRes, closedRes] = await Promise.allSettled([
        api("/dashboard/summary"),
        api("/dashboard/trending?limit=5"),
        api("/campaigns?limit=100&sort=target_desc"),
        api("/campaigns?status=CLOSED&limit=20"),
      ]);

      if (sumRes.status === "fulfilled" && sumRes.value.data && !sumRes.value.data.message) {
        setSummary(sumRes.value.data);
      }
      if (trendRes.status === "fulfilled") {
        setTrending(ensureArray(trendRes.value.data));
      }
      if (pubRes.status === "fulfilled") {
        setCampaigns(ensureArray(pubRes.value.data));
      }
      if (closedRes.status === "fulfilled") {
        setClosedCampaigns(ensureArray(closedRes.value.data));
      }
      if (pubRes.status === "rejected" && sumRes.status === "rejected") {
        setError(pubRes.reason);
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
    const interval = setInterval(loadAll, 15000);
    return () => clearInterval(interval);
  }, [loadAll]);

  const allCampaigns = [...campaigns, ...closedCampaigns];
  const totalVerifiedFund =
    summary?.totalVerifiedDonations ??
    allCampaigns.reduce((sum, c) => sum + Number(c.raisedAmount ?? 0), 0);
  const totalTarget = allCampaigns.reduce((sum, c) => sum + Number(c.targetAmount ?? 0), 0);
  const totalDisbursed = summary?.totalDisbursed ?? 0;

  // Agregasi per kategori berdasarkan seluruh data yang dimuat
  const byCategory = Object.entries(CATEGORY_LABELS).map(([key, label]) => {
    const items = allCampaigns.filter((c) => c.category === key);
    const raised = items.reduce((s, c) => s + Number(c.raisedAmount ?? 0), 0);
    return { key, label, count: items.length, raised };
  });

  const maxCategoryRaised = Math.max(1, ...byCategory.map((b) => b.raised));

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-8">
      {/* Header + dashboard.jpeg Visual Bulletin */}
      <div className="grid gap-6 overflow-hidden rounded-3xl border border-paper-border bg-burgundy text-white shadow-xl lg:grid-cols-[1.1fr_0.9fr]">
        <div className="flex flex-col justify-between p-6 sm:p-8">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                Monitoring Transparansi Publik
              </span>
              <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold text-emerald-200">
                ● Auto-refresh 15 detik
              </span>
            </div>
            <h1 className="mt-4 font-serif text-3xl font-extrabold leading-tight sm:text-4xl">
              Dashboard Ringkasan & Dampak RuangAksi
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-paper-soft/85">
              Seluruh angka dihitung dari data tersimpan di server (hanya donasi berstatus{" "}
              <strong>VERIFIED</strong> dan laporan penyaluran tercatat). Diperbarui otomatis setiap 15 detik.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loadAll}
              className="rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-burgundy transition hover:bg-paper-soft"
            >
              ↻ Segarkan Sekarang
            </button>
            <Link
              to="/campaigns"
              className="rounded-xl border border-white/30 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/10"
            >
              Lihat Semua Kampanye →
            </Link>
            {lastUpdated ? (
              <span className="text-xs text-paper-soft/75">
                Terakhir diperbarui: {lastUpdated.toLocaleTimeString("id-ID")}
              </span>
            ) : null}
          </div>
        </div>

        <div className="relative min-h-[240px] bg-black/30">
          <img
            src="/images/dashboard.jpeg"
            width={922}
            height={1152}
            alt="RuangAksi Daily News — Buletin Transparansi Dashboard"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
          <p className="absolute bottom-4 left-4 rounded-xl bg-black/70 px-3 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur">
            Buletin RuangAksi: Transparansi hulu ke hilir
          </p>
        </div>
      </div>

      <ErrorBanner error={error} onRetry={loadAll} />

      {loading ? (
        <LoadingState message="Memuat ringkasan dashboard..." />
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Total Dana Terverifikasi
              </p>
              <p className="mt-2 font-serif text-2xl font-extrabold text-burgundy">
                {formatRupiah(totalVerifiedFund)}
              </p>
              <p className="mt-1 text-xs text-ink-muted">SUM(amount) donasi VERIFIED</p>
            </div>

            <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Total Penyaluran Tercatat
              </p>
              <p className="mt-2 font-serif text-2xl font-extrabold text-ink">
                {formatRupiah(totalDisbursed)}
              </p>
              <p className="mt-1 text-xs text-ink-muted">Akumulasi DisbursementReport</p>
            </div>

            <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Kampanye Publik & Selesai
              </p>
              <p className="mt-2 font-serif text-2xl font-extrabold text-ink">
                {campaigns.length} <span className="text-sm font-semibold text-ink-muted">aktif</span> /{" "}
                {closedCampaigns.length} <span className="text-sm font-semibold text-ink-muted">selesai</span>
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Total target {formatRupiah(totalTarget)}
              </p>
            </div>

            <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Isu Trending (7 Hari)
              </p>
              <p className="mt-2 font-serif text-2xl font-extrabold text-ink">
                {trending.length}
              </p>
              <p className="mt-1 text-xs text-ink-muted">Metrik berita + aktivitas kampanye</p>
            </div>
          </div>

          {/* Breakdown & Trending */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-paper-border bg-white p-6 shadow-sm">
              <h2 className="font-serif text-xl font-bold text-ink">
                Rekapitulasi Dana per Kategori Bantuan
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                Dihitung dari seluruh kampanye PUBLISHED & CLOSED (lintas halaman).
              </p>

              <div className="mt-5 space-y-4">
                {byCategory.map((cat) => {
                  const pct = Math.round((cat.raised / maxCategoryRaised) * 100);
                  return (
                    <div key={cat.key}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-ink">
                          {cat.label} ({cat.count} kampanye)
                        </span>
                        <span className="font-extrabold text-burgundy">
                          {formatRupiah(cat.raised)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-paper-soft">
                        <div
                          className="h-full rounded-full bg-burgundy transition-all duration-500"
                          style={{ width: `${cat.raised > 0 ? Math.max(4, pct) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-paper-border bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-serif text-xl font-bold text-ink">
                    Isu Sosial Teratas (Data Internal)
                  </h2>
                  <p className="mt-1 text-xs text-ink-muted">
                    Berdasarkan berita terbit & aktivitas kampanye 7 hari terakhir.
                  </p>
                </div>
                <Link to="/issues" className="text-xs font-bold text-burgundy hover:underline">
                  Semua isu →
                </Link>
              </div>

              <div className="mt-4 space-y-3">
                {trending.length === 0 ? (
                  <EmptyState
                    title="Belum ada data trending"
                    description="Endpoint /api/dashboard/trending akan menampilkan isu teraktif setelah berita & kampanye tersedia."
                  />
                ) : (
                  trending.map((item, idx) => (
                    <Link
                      key={item.id ?? idx}
                      to={`/issues/${item.slug ?? item.id}`}
                      className="flex items-start justify-between gap-3 rounded-xl border border-paper-border bg-paper-soft/50 p-3.5 transition hover:border-burgundy/40"
                    >
                      <div>
                        <p className="font-serif text-sm font-bold text-ink">
                          #{idx + 1} {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {item.category} • {item.location ?? "Indonesia"}
                        </p>
                      </div>
                      <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-extrabold text-burgundy border border-paper-border">
                        Skor {item.score ?? item.trendingScore ?? "—"}
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Campaign Funding Table */}
          <section className="rounded-2xl border border-paper-border bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-serif text-xl font-bold text-ink">
                  Progres Kampanye & Akuntabilitas
                </h2>
                <p className="text-xs text-ink-muted">
                  Daftar kampanye publik beserta total donasi terverifikasi.
                </p>
              </div>
              <Link to="/campaigns" className="text-xs font-bold text-burgundy hover:underline">
                Donation Hub →
              </Link>
            </div>

            {allCampaigns.length === 0 ? (
              <EmptyState
                title="Belum ada kampanye publik"
                description="Kampanye yang berstatus PUBLISHED atau CLOSED akan tampil otomatis di sini."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-paper-border text-left text-sm">
                  <thead className="bg-paper-soft/70 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    <tr>
                      <th className="px-4 py-3">Kampanye</th>
                      <th className="px-4 py-3">Organisasi</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Dana Terkumpul</th>
                      <th className="px-4 py-3">Target</th>
                      <th className="px-4 py-3">Batas Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-paper-border/70">
                    {allCampaigns.slice(0, 10).map((c) => (
                      <tr key={c.id} className="hover:bg-paper-soft/40">
                        <td className="px-4 py-3 font-semibold text-ink">
                          <Link to={`/campaigns/${c.id}`} className="hover:text-burgundy hover:underline">
                            {c.title}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-muted">
                          {c.organization?.name ?? "—"}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="px-4 py-3 font-bold text-burgundy">
                          {formatRupiah(c.raisedAmount ?? 0)}
                        </td>
                        <td className="px-4 py-3 text-ink-muted">
                          {formatRupiah(c.targetAmount)}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-muted">
                          {formatDate(c.endAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
