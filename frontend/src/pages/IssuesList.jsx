import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";
import { inputClass } from "../components/FormField";
import { useDebouncedValue } from "../lib/hooks";
import { api, buildQuery, ensureArray, formatDate } from "../lib/api";

export default function IssuesList() {
  const [issues, setIssues] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q, 300);
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const fetchIssues = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery({ debouncedQ, category, location, sort, page, limit: 9 });
      const res = await api(`/issues${qs}`);
      setIssues(ensureArray(res.data));
      setMeta(res.meta ?? null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, category, location, sort, page]);

  useEffect(() => {
    fetchIssues();
  }, [fetchIssues]);

  const resetFilters = () => {
    setQ("");
    setCategory("");
    setLocation("");
    setSort("newest");
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-paper-border pb-6">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-burgundy">
            Pilar 01 • INFORM
          </p>
          <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink sm:text-4xl">
            Daftar Isu Sosial Indonesia
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            Telusuri isu sosial dan lingkungan terkurasi beserta berita terkait dan kampanye aksi yang relevan.
          </p>
        </div>
        <Link
          to="/news"
          className="rounded-xl border border-paper-border bg-white px-4 py-2.5 text-xs font-bold text-burgundy hover:border-burgundy"
        >
          Lihat Berita Terkini →
        </Link>
      </div>

      {/* Filter Toolbar */}
      <div className="grid gap-3 rounded-2xl border border-paper-border bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
        <input
          type="text"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Cari judul atau ringkasan isu..."
          className={inputClass(false)}
        />
        <input
          type="text"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          placeholder="Filter kategori (mis. Lingkungan)"
          className={inputClass(false)}
        />
        <input
          type="text"
          value={location}
          onChange={(e) => {
            setLocation(e.target.value);
            setPage(1);
          }}
          placeholder="Filter lokasi (mis. Sumatera)"
          className={inputClass(false)}
        />
        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          aria-label="Urutkan isu"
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
          className="rounded-xl border border-paper-border bg-paper-soft px-4 py-2.5 text-xs font-bold text-ink-muted hover:text-ink"
        >
          Reset
        </button>
      </div>

      <ErrorBanner error={error} onRetry={fetchIssues} />

      {loading ? (
        <LoadingState message="Memuat daftar isu sosial..." />
      ) : issues.length === 0 ? (
        <EmptyState
          title="Belum ada isu yang sesuai"
          description="Tidak ditemukan isu untuk filter saat ini. Coba ubah kata kunci atau reset filter."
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
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {issues.map((issue) => (
            <article
              key={issue.id}
              className="flex flex-col justify-between rounded-2xl border border-paper-border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-burgundy/35 hover:shadow-md"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-md border border-paper-border bg-paper-soft px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-burgundy">
                    {issue.category}
                  </span>
                  <StatusBadge status={issue.status} />
                </div>

                <Link to={`/issues/${issue.slug ?? issue.id}`} className="mt-3 block">
                  <h2 className="font-serif text-xl font-bold text-ink transition hover:text-burgundy">
                    {issue.title}
                  </h2>
                </Link>

                {issue.location ? (
                  <p className="mt-1 text-xs font-semibold text-ink-muted">
                    Lokasi: {issue.location}
                  </p>
                ) : null}

                <p className="mt-3 text-sm leading-relaxed text-ink-muted line-clamp-3">
                  {issue.summary}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-paper-border/70 pt-3 text-xs text-ink-muted">
                <span>
                  {issue.newsCount ?? 0} berita • {issue.campaignCount ?? 0} kampanye
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-[11px]">{formatDate(issue.createdAt)}</span>
                  <Link
                    to={`/issues/${issue.slug ?? issue.id}`}
                    className="font-extrabold text-burgundy hover:underline"
                  >
                    Detail →
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {meta ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-paper-border bg-white px-4 py-3 text-xs text-ink-muted">
          <span>
            Halaman <strong className="text-ink">{meta.page}</strong> dari{" "}
            <strong className="text-ink">{meta.totalPages}</strong> ({meta.total} isu)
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
