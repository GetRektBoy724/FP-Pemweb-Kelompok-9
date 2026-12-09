import { Link } from "react-router-dom";
import { formatDate } from "../lib/api";

export default function NewsCard({ news, image }) {
  // Mendukung baik objek `news` dari API maupun props langsung (backward-compatible)
  const title = news?.title ?? "";
  const summary = news?.summary ?? "";
  const sourceName = news?.sourceName ?? "Sumber Terkurasi";
  const sourceUrl = news?.sourceUrl ?? "#";
  const publishedAt = news?.publishedAt ? formatDate(news.publishedAt) : "—";
  const issues = Array.isArray(news?.issues) ? news.issues : [];
  const isExternal = /^https?:\/\//i.test(sourceUrl);

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-paper-border bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-burgundy/30 hover:shadow-md">
      {image ? (
        <div className="overflow-hidden border-b border-paper-border bg-paper-soft">
          <img
            src={image}
            alt={title}
            loading="lazy"
            className="h-44 w-full object-cover transition duration-500 group-hover:scale-105"
          />
        </div>
      ) : null}

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-burgundy">
            <span className="rounded-md bg-paper-soft px-2 py-0.5 border border-paper-border">
              {sourceName}
            </span>
            <span className="text-ink-muted">• {publishedAt}</span>
          </div>

          <h3 className="mt-3 font-serif text-lg font-bold leading-snug text-ink group-hover:text-burgundy transition">
            {title}
          </h3>

          <p className="mt-2.5 text-sm leading-relaxed text-ink-muted line-clamp-3">
            {summary}
          </p>

          {issues.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {issues.map((issue) => (
                <Link
                  key={issue.id ?? issue.slug}
                  to={`/issues/${issue.slug ?? issue.id}`}
                  className="rounded-full border border-paper-border bg-paper-soft px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted transition hover:border-burgundy/40 hover:text-burgundy"
                >
                  #{issue.title}
                </Link>
              ))}
            </div>
          ) : null}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-paper-border/70 pt-3">
          <span className="text-[11px] text-ink-muted">Metadata kurasi • Tautan sumber asli</span>
          {isExternal ? (
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-burgundy transition hover:gap-2.5"
            >
              Buka Sumber ↗
            </a>
          ) : (
            <Link
              to="/news"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-burgundy transition hover:gap-2.5"
            >
              Detail Berita →
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
