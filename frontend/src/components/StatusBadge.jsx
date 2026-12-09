const STATUS_STYLES = {
  // Campaign
  DRAFT: "bg-stone-100 text-stone-700 border-stone-300",
  SUBMITTED: "bg-sky-50 text-sky-800 border-sky-200",
  UNDER_REVIEW: "bg-amber-50 text-amber-800 border-amber-300",
  PUBLISHED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  REJECTED: "bg-red-50 text-red-800 border-red-200",
  WITHDRAWN: "bg-neutral-100 text-neutral-600 border-neutral-300",
  CLOSED: "bg-stone-200 text-stone-800 border-stone-300",
  // Donation & Organization
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  PROOF_SUBMITTED: "bg-orange-50 text-orange-800 border-orange-200",
  VERIFIED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-neutral-100 text-neutral-600 border-neutral-300",
  ACTIVE: "bg-emerald-50 text-emerald-800 border-emerald-200",
  ARCHIVED: "bg-stone-100 text-stone-600 border-stone-300",
  // Audit tags
  DONASI: "bg-emerald-50 text-emerald-800 border-emerald-200",
  ALOKASI: "bg-amber-50 text-amber-800 border-amber-200",
  AUDIT: "bg-sky-50 text-sky-800 border-sky-200",
};

const STATUS_LABELS = {
  DRAFT: "DRAFT",
  SUBMITTED: "SUBMITTED",
  UNDER_REVIEW: "UNDER_REVIEW",
  PUBLISHED: "PUBLISHED",
  REJECTED: "REJECTED",
  WITHDRAWN: "WITHDRAWN",
  CLOSED: "CLOSED",
  PENDING: "PENDING",
  PROOF_SUBMITTED: "PROOF_SUBMITTED",
  VERIFIED: "VERIFIED",
  CANCELLED: "CANCELLED",
  ACTIVE: "ACTIVE",
  ARCHIVED: "ARCHIVED",
};

export default function StatusBadge({ status, label, className = "" }) {
  const key = String(status ?? "").toUpperCase();
  const style = STATUS_STYLES[key] ?? "bg-stone-100 text-stone-700 border-stone-200";
  const text = label ?? STATUS_LABELS[key] ?? (status || "—");

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase ${style} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {text}
    </span>
  );
}
