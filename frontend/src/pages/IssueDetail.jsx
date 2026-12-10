import { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import NewsCard from "../components/NewsCard";
import CampaignCard from "../components/CampaignCard";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";
import { api, ensureArray, formatDate } from "../lib/api";

export default function IssueDetail() {
  const { id } = useParams();
  const [issue, setIssue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchIssue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api(`/issues/${encodeURIComponent(id)}`);
      setIssue(res.data ?? null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchIssue();
  }, [fetchIssue]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8">
        <LoadingState message="Memuat detail isu..." />
      </div>
    );
  }

  // error.stale = request lama yang di-abort (race GET) — bukan error nyata.
  if ((error && !error.stale) || (!issue && !loading)) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-12 sm:px-8">
        <ErrorBanner error={error ?? { message: "Isu tidak ditemukan", status: 404 }} onRetry={fetchIssue} />
        <Link to="/issues" className="inline-block text-sm font-bold text-burgundy hover:underline">
          ← Kembali ke Daftar Isu
        </Link>
      </div>
    );
  }

  const newsList = ensureArray(issue.news);
  const campaignsList = ensureArray(issue.campaigns);

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-8">
      <div>
        <Link to="/issues" className="text-xs font-bold text-burgundy hover:underline">
          ← Kembali ke Daftar Isu
        </Link>

        <div className="mt-4 rounded-3xl border border-paper-border bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-paper-border bg-paper-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-burgundy">
              {issue.category}
            </span>
            <StatusBadge status={issue.status} />
            {issue.location ? (
              <span className="text-xs font-semibold text-ink-muted">• Lokasi: {issue.location}</span>
            ) : null}
            <span className="text-xs text-ink-muted">• Dibuat {formatDate(issue.createdAt)}</span>
          </div>

          <h1 className="mt-4 font-serif text-3xl font-extrabold text-ink sm:text-4xl">
            {issue.title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-muted">{issue.summary}</p>
        </div>
      </div>

      {/* Berita Terkait (M2M IssueNews) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
              Relasi IssueNews
            </p>
            <h2 className="font-serif text-2xl font-bold text-ink">
              Berita Terkurasi Terkait ({newsList.length})
            </h2>
          </div>
          <Link to={`/news?issueId=${issue.id}`} className="text-xs font-bold text-burgundy hover:underline">
            Lihat di Daftar Berita →
          </Link>
        </div>

        {newsList.length === 0 ? (
          <EmptyState
            title="Belum ada berita terkait"
            description="Admin belum menautkan berita terkurasi untuk isu ini."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {newsList.map((n) => (
              <NewsCard key={n.id} news={n} />
            ))}
          </div>
        )}
      </section>

      {/* Kampanye Terkait */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
              Pilar 02 • SUPPORT
            </p>
            <h2 className="font-serif text-2xl font-bold text-ink">
              Kampanye Aksi Terkait ({campaignsList.length})
            </h2>
          </div>
          <Link to="/campaigns" className="text-xs font-bold text-burgundy hover:underline">
            Semua Kampanye →
          </Link>
        </div>

        {campaignsList.length === 0 ? (
          <EmptyState
            title="Belum ada kampanye aktif untuk isu ini"
            description="Organisasi terverifikasi dapat mengajukan kampanye baru yang terhubung ke isu ini."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {campaignsList.map((c) => (
              <CampaignCard key={c.id} campaign={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
