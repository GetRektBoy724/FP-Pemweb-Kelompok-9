import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import NewsCard from "../components/NewsCard";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";
import { inputClass } from "../components/FormField";
import { useDebouncedValue } from "../lib/hooks";
import { api, buildQuery, ensureArray } from "../lib/api";

export default function NewsList() {
  const [searchParams] = useSearchParams();
  const [news, setNews] = useState([]);
  const [issuesOptions, setIssuesOptions] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q, 300);
  const [issueId, setIssueId] = useState(searchParams.get("issueId") ?? "");
  const [source, setSource] = useState("");
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  // Dropdown pilihan isu diambil dari endpoint backend
  useEffect(() => {
    api("/issues?limit=100")
      .then((res) => setIssuesOptions(ensureArray(res.data)))
      .catch(() => setIssuesOptions([]));
  }, []);

  const fetchNews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery({ debouncedQ, issueId, source, dari, sampai, sort, page, limit: 8 });
      const res = await api(`/news${qs}`);
      setNews(ensureArray(res.data));
      setMeta(res.meta ?? null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, issueId, source, dari, sampai, sort, page]);

  useEffect(() => {
    fetchNews();
  }, [fetchNews]);

  const resetFilters = () => {
    setQ("");
    setIssueId("");
    setSource("");
    setDari("");
    setSampai("");
    setSort("newest");
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-8">
      <div className="border-b border-paper-border pb-6">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-burgundy">
          Kurasi Media & Sumber Asli
        </p>
        <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink sm:text-4xl">
          Daftar Berita Terkini
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-muted">
          Setiap berita hanya menyimpan ringkasan kurasi, nama media, tanggal terbit, dan tautan ke sumber asli.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="grid gap-3 rounded-2xl border border-paper-border bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6">
        <input
          type="text"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Cari berita..."
          className={inputClass(false)}
        />

        <select
          value={issueId}
          onChange={(e) => {
            setIssueId(e.target.value);
            setPage(1);
          }}
          aria-label="Filter isu"
          className={inputClass(false)}
        >
          <option value="">Semua Isu</option>
          {issuesOptions.map((iss) => (
            <option key={iss.id} value={iss.id}>
              {iss.title}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setPage(1);
          }}
          placeholder="Sumber media..."
          className={inputClass(false)}
        />

        <input
          type="date"
          value={dari}
          onChange={(e) => {
            setDari(e.target.value);
            setPage(1);
          }}
          aria-label="Dari tanggal"
          className={inputClass(false)}
        />

        <input
          type="date"
          value={sampai}
          onChange={(e) => {
            setSampai(e.target.value);
            setPage(1);
          }}
          aria-label="Sampai tanggal"
          className={inputClass(false)}
        />

        <div className="flex gap-2">
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            aria-label="Urutkan berita"
            className={inputClass(false)}
          >
            <option value="newest">Terbaru</option>
            <option value="oldest">Terlama</option>
            <option value="title_asc">Judul A–Z</option>
            <option value="title_desc">Judul Z–A</option>
          </select>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-xl border border-paper-border bg-paper-soft px-3 py-2 text-xs font-bold text-ink-muted hover:text-ink"
          >
            Reset
          </button>
        </div>
      </div>

      <ErrorBanner error={error} onRetry={fetchNews} />

      {loading ? (
        <LoadingState message="Memuat berita terkurasi..." />
      ) : news.length === 0 ? (
        <EmptyState
          title="Belum ada berita yang cocok"
          description="Coba ubah rentang tanggal, sumber media, atau reset filter."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white"
            >
              Reset Filter
            </button>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {news.map((item) => (
            <NewsCard key={item.id} news={item} />
          ))}
        </div>
      )}

      {meta ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-paper-border bg-white px-4 py-3 text-xs text-ink-muted">
          <span>
            Halaman <strong className="text-ink">{meta.page}</strong> dari{" "}
            <strong className="text-ink">{meta.totalPages}</strong> ({meta.total} berita)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={meta.page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-paper-border px-3 py-1.5 font-bold text-ink disabled:opacity-40"
            >
              ← Sebelumnya
            </button>
            <button
              type="button"
              disabled={meta.page >= meta.totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-paper-border px-3 py-1.5 font-bold text-ink disabled:opacity-40"
            >
              Berikutnya →
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
