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

// Label manusia (Bahasa Indonesia) — kode enum teknis tidak boleh tampil ke
// pengguna. `label` prop tetap menimpa untuk kasus khusus (mis. filter tab).
const STATUS_LABELS = {
  // Campaign
  DRAFT: "Draft",
  SUBMITTED: "Diajukan",
  UNDER_REVIEW: "Sedang Direview",
  PUBLISHED: "Tayang",
  REJECTED: "Ditolak",
  WITHDRAWN: "Ditarik",
  CLOSED: "Selesai",
  // Donation & Organization
  PENDING: "Menunggu Bukti",
  PROOF_SUBMITTED: "Bukti Terkirim",
  VERIFIED: "Terverifikasi",
  CANCELLED: "Dibatalkan",
  ACTIVE: "Aktif",
  ARCHIVED: "Diarsipkan",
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
