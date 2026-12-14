import { useEffect, useState, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import CampaignCard from "../components/CampaignCard";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";
import { inputClass } from "../components/FormField";
import { useDebouncedValue } from "../lib/hooks";
import { api, buildQuery, CATEGORY_OPTIONS, ensureArray } from "../lib/api";

const DEFAULTS = { status: "PUBLISHED", q: "", issueId: "", category: "", sort: "newest", page: "1" };
const URL_KEYS = Object.keys(DEFAULTS);

function readFilters(params) {
  const values = Object.fromEntries(URL_KEYS.map((key) => [key, params.get(key) ?? DEFAULTS[key]]));
  const validSorts = ["newest", "oldest", "ending_soon", "target_desc", "title_asc", "title_desc"];
  if (!["PUBLISHED", "CLOSED"].includes(values.status)) values.status = DEFAULTS.status;
  if (!CATEGORY_OPTIONS.some((option) => option.value === values.category)) values.category = "";
  if (!validSorts.includes(values.sort)) values.sort = DEFAULTS.sort;
  if (!/^\d+$/.test(values.page) || Number(values.page) < 1) values.page = DEFAULTS.page;
  return values;
}

export default function CampaignsList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [campaigns, setCampaigns] = useState([]);
  const [issuesOptions, setIssuesOptions] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const filters = readFilters(searchParams);
  const { status, q, issueId, category, sort, page } = filters;
  const debouncedQ = useDebouncedValue(q, 300);

  // Search params adalah sumber state: refresh, tautan bersama, serta tombol back/forward
  // memulihkan filter yang sama saat refresh atau tautan dibagikan.

  // Kanonikalisasi: nilai tidak valid di URL (mis. ?status=HACKED) dibersihkan oleh
  // readFilters untuk fetch, tapi URL aslinya masih menampilkan nilai sampah. Efek ini
  // menulis ulang URL ke bentuk tersanitasi sekali saja saat mount (dan saat searchParams
  // berubah menjadi nilai invalid dari luar), sehingga address bar selalu konsisten
  // dengan apa yang ditampilkan halaman.
  useEffect(() => {
    const needsRewrite = URL_KEYS.some((key) => (searchParams.get(key) ?? DEFAULTS[key]) !== filters[key]);
    if (!needsRewrite) return;
    const params = new URLSearchParams();
    URL_KEYS.forEach((key) => {
      if (filters[key] !== DEFAULTS[key]) params.set(key, filters[key]);
    });
    setSearchParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    api("/issues?limit=100")
      .then((res) => setIssuesOptions(ensureArray(res.data)))
      .catch(() => setIssuesOptions([]));
  }, []);

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery({ status, q: debouncedQ, issueId, category, sort, page, limit: 9 });
      const res = await api(`/campaigns${qs}`);
      setCampaigns(ensureArray(res.data));
      setMeta(res.meta ?? null);
    } catch (err) {
      if (!err.stale) setError(err);
    } finally {
      setLoading(false);
    }
  }, [status, debouncedQ, issueId, category, sort, page]);

  useEffect(() => { fetchCampaigns(); }, [fetchCampaigns]);

  const updateFilter = (key, value) => {
    const next = { ...filters, [key]: value, ...(key === "page" ? {} : { page: "1" }) };
    const params = new URLSearchParams();
    URL_KEYS.forEach((filterKey) => {
      if (next[filterKey] !== DEFAULTS[filterKey]) params.set(filterKey, next[filterKey]);
    });
    setSearchParams(params, { replace: true });
  };

  const resetFilters = () => setSearchParams({}, { replace: true });

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-paper-border pb-6">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-burgundy">Pilar 02 • SUPPORT (Donation Hub)</p>
          <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink sm:text-4xl">Katalog Kampanye Donasi</h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">Semua kampanye publik berasal dari organisasi terverifikasi admin. Progres dana hanya menghitung donasi berstatus <strong>VERIFIED</strong>.</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-paper-border bg-white p-1" role="group" aria-label="Status kampanye">
          {[{ value: "PUBLISHED", label: "Aktif (PUBLISHED)" }, { value: "CLOSED", label: "Selesai (CLOSED)" }].map((tab) => (
            <button key={tab.value} type="button" aria-pressed={status === tab.value} onClick={() => updateFilter("status", tab.value)} className={`min-h-10 rounded-lg px-3.5 py-2 text-xs font-bold transition ${status === tab.value ? "bg-burgundy text-white" : "text-ink-muted hover:text-ink"}`}>
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <section aria-label="Filter kampanye" className="grid gap-3 rounded-2xl border border-paper-border bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
        <label className="sr-only" htmlFor="campaign-search">Cari kampanye</label>
        <input id="campaign-search" type="search" value={q} onChange={(e) => updateFilter("q", e.target.value)} placeholder="Cari judul atau deskripsi kampanye..." className={inputClass(false)} />
        <label className="sr-only" htmlFor="campaign-issue">Filter isu</label>
        <select id="campaign-issue" value={issueId} onChange={(e) => updateFilter("issueId", e.target.value)} aria-label="Filter isu" className={inputClass(false)}>
          <option value="">Semua Isu</option>
          {issuesOptions.map((iss) => <option key={iss.id} value={iss.id}>{iss.title}</option>)}
        </select>
        <label className="sr-only" htmlFor="campaign-category">Filter kategori</label>
        <select id="campaign-category" value={category} onChange={(e) => updateFilter("category", e.target.value)} className={inputClass(false)}>
          <option value="">Semua Kategori</option>
          {CATEGORY_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <label className="sr-only" htmlFor="campaign-sort">Urutkan kampanye</label>
        <select id="campaign-sort" value={sort} onChange={(e) => updateFilter("sort", e.target.value)} className={inputClass(false)}>
          <option value="newest">Terbaru</option><option value="oldest">Terlama</option><option value="ending_soon">Segera Berakhir</option><option value="target_desc">Target Terbesar</option><option value="title_asc">Judul A–Z</option><option value="title_desc">Judul Z–A</option>
        </select>
        <button type="button" onClick={resetFilters} className="min-h-10 rounded-xl border border-paper-border bg-paper-soft px-4 py-2.5 text-xs font-bold text-ink-muted hover:text-ink">Reset</button>
      </section>

      <p className="sr-only" aria-live="polite">{loading ? "Memuat kampanye" : `${meta?.total ?? campaigns.length} kampanye ditemukan`}</p>
      <ErrorBanner error={error} onRetry={fetchCampaigns} />
      {loading ? <LoadingState message="Memuat katalog kampanye..." /> : campaigns.length === 0 ? (
        <EmptyState title="Tidak ada kampanye ditemukan" description="Coba ubah filter kategori, isu, atau status kampanye." action={<div className="flex gap-2"><button type="button" onClick={resetFilters} className="rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white">Reset Filter</button><Link to="/organization/campaigns" className="rounded-xl border border-paper-border px-4 py-2 text-xs font-bold text-ink">Ajukan Kampanye</Link></div>} />
      ) : <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{campaigns.map((camp) => <CampaignCard key={camp.id} campaign={camp} />)}</div>}

      {meta ? <nav aria-label="Navigasi halaman kampanye" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-paper-border bg-white px-4 py-3 text-xs text-ink-muted">
        <span>Halaman <strong className="text-ink">{meta.page}</strong> dari <strong className="text-ink">{meta.totalPages}</strong> ({meta.total} kampanye)</span>
        <div className="flex gap-2">
          <button type="button" disabled={meta.page <= 1 || loading} onClick={() => updateFilter("page", String(Math.max(1, meta.page - 1)))} className="min-h-10 rounded-lg border border-paper-border px-3 py-1.5 font-bold text-ink disabled:opacity-40">← Sebelumnya</button>
          <button type="button" disabled={meta.page >= meta.totalPages || loading} onClick={() => updateFilter("page", String(meta.page + 1))} className="min-h-10 rounded-lg border border-paper-border px-3 py-1.5 font-bold text-ink disabled:opacity-40">Berikutnya →</button>
        </div>
      </nav> : null}
    </div>
  );
}
