import { Link } from "react-router-dom";
import StatusBadge from "./StatusBadge";
import { CATEGORY_LABELS, formatDate, formatRupiah } from "../lib/api";

export default function CampaignCard({ campaign }) {
  const raised = Number(campaign.raisedAmount ?? 0);
  const target = Math.max(1, Number(campaign.targetAmount ?? 1));
  const pct = Math.min(100, Math.round((raised / target) * 100));
  const orgName = campaign.organization?.name ?? "Organisasi Terverifikasi";
  const orgVerified = campaign.organization?.verificationStatus === "VERIFIED";

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-paper-border bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-burgundy/30 hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-md border border-paper-border bg-paper-soft px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-burgundy">
            {CATEGORY_LABELS[campaign.category] ?? campaign.category}
          </span>
          <StatusBadge status={campaign.status} />
        </div>

        <Link to={`/campaigns/${campaign.id}`} className="mt-3 block">
          <h3 className="font-serif text-xl font-bold leading-snug text-ink transition group-hover:text-burgundy">
            {campaign.title}
          </h3>
        </Link>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <span className="font-semibold text-ink">{orgName}</span>
          {orgVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">
              ✓ Terverifikasi
            </span>
          ) : null}
          {campaign.issue?.title ? (
            <span>
              • Isu:{" "}
              <Link
                to={`/issues/${campaign.issue.slug ?? campaign.issue.id}`}
                className="font-semibold text-burgundy hover:underline"
              >
                {campaign.issue.title}
              </Link>
            </span>
          ) : null}
        </div>

        <p className="mt-3 text-sm leading-relaxed text-ink-muted line-clamp-2">
          {campaign.description}
        </p>
      </div>

      <div className="mt-5 space-y-3 border-t border-paper-border/70 pt-4">
        <div>
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-bold text-ink">{formatRupiah(raised)}</span>
            <span className="text-ink-muted">dari {formatRupiah(target)} ({pct}%)</span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-paper-soft">
            <div
              className="h-full rounded-full bg-burgundy transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span>
            {campaign.donationCount ?? 0} donasi terverifikasi • s.d. {formatDate(campaign.endAt)}
          </span>
          <Link
            to={`/campaigns/${campaign.id}`}
            className="font-extrabold text-burgundy transition hover:underline"
          >
            Detail →
          </Link>
        </div>
      </div>
    </article>
  );
}
