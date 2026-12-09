import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import CampaignCard from "../components/CampaignCard";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";
import { inputClass } from "../components/FormField";
import { useDebouncedValue } from "../lib/hooks";
import { api, buildQuery, CATEGORY_OPTIONS, ensureArray } from "../lib/api";

export default function CampaignsList() {
  const [campaigns, setCampaigns] = useState([]);
  const [issuesOptions, setIssuesOptions] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [status, setStatus] = useState("PUBLISHED");
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q, 300);
  const [issueId, setIssueId] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  // Ambil daftar isu dari backend untuk dropdown
  useEffect(() => {
    api("/issues?limit=100")
      .then((res) => setIssuesOptions(ensureArray(res.data)))
      .catch(() => setIssuesOptions([]));
  }, []);

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery({ status, debouncedQ, issueId, category, sort, page, limit: 9 });
      const res = await api(`/campaigns${qs}`);
      setCampaigns(ensureArray(res.data));
      setMeta(res.meta ?? null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [status, debouncedQ, issueId, category, sort, page]);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  const resetFilters = () => {
    setStatus("PUBLISHED");
    setQ("");
    setIssueId("");
    setCategory("");
    setSort("newest");
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-paper-border pb-6">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-burgundy">
            Pilar 02 • SUPPORT (Donation Hub)
          </p>
          <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink sm:text-4xl">
            Katalog Kampanye Donasi
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            Semua kampanye publik berasal dari organisasi terverifikasi admin. Progres dana hanya menghitung donasi berstatus <strong>VERIFIED</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-paper-border bg-white p-1">
          {[
            { value: "PUBLISHED", label: "Aktif (PUBLISHED)" },
            { value: "CLOSED", label: "Selesai (CLOSED)" },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setStatus(tab.value);
                setPage(1);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                status === tab.value
                  ? "bg-burgundy text-white"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter bar */}
      <div className="grid gap-3 rounded-2xl border border-paper-border bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
        <input
          type="text"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Cari judul atau deskripsi kampanye..."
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

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          aria-label="Filter kategori"
          className={inputClass(false)}
        >
          <option value="">Semua Kategori</option>
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          aria-label="Urutkan kampanye"
          className={inputClass(false)}
        >
          <option value="newest">Terbaru</option>
          <option value="oldest">Terlama</option>
          <option value="ending_soon">Segera Berakhir</option>
          <option value="target_desc">Target Terbesar</option>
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

      <ErrorBanner error={error} onRetry={fetchCampaigns} />

      {loading ? (
        <LoadingState message="Memuat katalog kampanye..." />
      ) : campaigns.length === 0 ? (
        <EmptyState
          title="Tidak ada kampanye ditemukan"
          description="Coba ubah filter kategori, isu, atau beralih antara kampanye PUBLISHED dan CLOSED."
          action={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white"
              >
                Reset Filter
              </button>
              <Link
                to="/organization/campaigns"
                className="rounded-xl border border-paper-border px-4 py-2 text-xs font-bold text-ink"
              >
                Ajukan Kampanye
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((camp) => (
            <CampaignCard key={camp.id} campaign={camp} />
          ))}
        </div>
      )}

      {meta ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-paper-border bg-white px-4 py-3 text-xs text-ink-muted">
          <span>
            Halaman <strong className="text-ink">{meta.page}</strong> dari{" "}
            <strong className="text-ink">{meta.totalPages}</strong> ({meta.total} kampanye)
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
