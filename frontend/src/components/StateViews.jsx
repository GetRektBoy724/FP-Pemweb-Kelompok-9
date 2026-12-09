export function LoadingState({ message = "Memuat data dari server..." }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-paper-border bg-white/80 px-6 py-12 text-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-paper-border border-t-burgundy" />
      <p className="mt-3 text-sm font-medium text-ink-muted">{message}</p>
    </div>
  );
}

export function EmptyState({
  title = "Belum ada data",
  description = "Tidak ditemukan data yang sesuai dengan filter atau pencarian saat ini.",
  action,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-paper-border bg-paper-soft/50 px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-paper-border bg-white text-lg text-burgundy">
        ∅
      </div>
      <h3 className="mt-3 font-serif text-lg font-bold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-ink-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorBanner({ error, message, onRetry, className = "" }) {
  // Respons basi (di-abort karena ada pencarian/filter baru) bukan error — jangan tampilkan.
  if (error?.stale) return null;
  const msg = error?.message ?? message;
  if (!msg) return null;
  const status = error?.status;
  const fieldErrors = error?.errors && typeof error.errors === "object" ? Object.entries(error.errors) : [];

  return (
    <div
      role="alert"
      className={`rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {status ? (
              <span className="rounded bg-red-700 px-1.5 py-0.5 text-[11px] font-bold text-white">
                HTTP {status}
              </span>
            ) : null}
            <p className="font-semibold">{msg}</p>
          </div>
          {fieldErrors.length > 0 ? (
            <ul className="list-disc pl-5 text-xs text-red-800">
              {fieldErrors.map(([k, v]) => (
                <li key={k}>
                  <span className="font-semibold">{k === "_" ? "Aturan" : k}:</span> {v}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-bold text-red-800 transition hover:bg-red-100"
          >
            Coba lagi
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function SuccessBanner({ message, onClose, className = "" }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className={`flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 ${className}`}
    >
      <span>{message}</span>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          className="rounded px-2 py-0.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
        >
          Tutup
        </button>
      ) : null}
    </div>
  );
}
