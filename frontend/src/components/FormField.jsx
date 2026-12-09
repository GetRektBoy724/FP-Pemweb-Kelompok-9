export function inputClass(hasError = false) {
  return `w-full rounded-xl border px-3.5 py-2.5 text-sm text-ink bg-white transition placeholder:text-ink-muted/60 focus:outline-none focus:ring-2 ${
    hasError
      ? "border-red-400 focus:border-red-500 focus:ring-red-200"
      : "border-paper-border focus:border-burgundy focus:ring-burgundy/15"
  }`;
}

export default function FormField({ label, htmlFor, error, hint, requiredMark = false, children }) {
  return (
    <div className="space-y-1.5">
      {label ? (
        <label htmlFor={htmlFor} className="block text-xs font-bold uppercase tracking-wider text-ink-muted">
          {label}
          {requiredMark ? <span className="ml-1 text-red-600">*</span> : null}
        </label>
      ) : null}
      {children}
      {hint && !error ? <p className="text-xs text-ink-muted">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-xs font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
