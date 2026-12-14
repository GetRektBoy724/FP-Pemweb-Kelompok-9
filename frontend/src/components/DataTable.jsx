import { useState, useEffect } from "react";
import { LoadingState, EmptyState, ErrorBanner } from "./StateViews";
import { inputClass } from "./FormField";

// Debounce pencarian 300ms: satu request per jeda ketik, bukan satu per huruf.
const SEARCH_DEBOUNCE_MS = 300;

export default function DataTable({
  // Toolbar props
  searchValue,
  onSearchChange,
  searchPlaceholder = "Cari data...",
  filters = null,
  sortValue,
  onSortChange,
  sortOptions = [],
  onResetFilters,
  // Data props
  columns = [],
  rows = [],
  keyField = "id",
  loading = false,
  error = null,
  onRetry,
  emptyTitle = "Data tidak ditemukan",
  emptyDescription = "Coba ubah kata kunci pencarian atau filter yang dipilih.",
  // Pagination
  meta = null,
  onPageChange,
  renderMobileCard,
}) {
  const page = meta?.page ?? 1;
  const totalPages = meta?.totalPages ?? 1;
  const total = meta?.total ?? rows.length;

  const [searchTerm, setSearchTerm] = useState(searchValue ?? "");

  // Sinkron bila nilai dikontrol dari luar (mis. tombol Reset).
  useEffect(() => {
    setSearchTerm(searchValue ?? "");
  }, [searchValue]);

  // Emit nilai ketik hanya setelah jeda 300ms.
  useEffect(() => {
    if (searchTerm === (searchValue ?? "")) return;
    const timer = setTimeout(() => onSearchChange?.(searchTerm), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm]);

  return (
    <div className="space-y-4">
      {(onSearchChange || filters || sortOptions.length > 0) && (
        <div className="flex flex-col gap-3 rounded-2xl border border-paper-border bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {onSearchChange ? (
              <div className="min-w-[220px] flex-1">
                <input
                  type="search"
                  aria-label={searchPlaceholder}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={searchPlaceholder}
                  className={inputClass(false)}
                />
              </div>
            ) : null}
            {filters}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {sortOptions.length > 0 && onSortChange ? (
              <select
                value={sortValue ?? sortOptions[0]?.value ?? ""}
                onChange={(e) => onSortChange(e.target.value)}
                aria-label="Urutkan"
                className="max-w-full rounded-xl border border-paper-border bg-white px-3 py-2.5 text-sm font-medium text-ink focus:border-burgundy focus:outline-none"
              >
                {sortOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : null}
            {onResetFilters ? (
              <button
                type="button"
                onClick={onResetFilters}
                className="rounded-xl border border-paper-border bg-paper-soft px-3.5 py-2.5 text-xs font-bold text-ink-muted transition hover:bg-paper-border/50 hover:text-ink"
              >
                Reset
              </button>
            ) : null}
          </div>
        </div>
      )}

      <ErrorBanner error={error} onRetry={onRetry} />

      {loading ? (
        <LoadingState />
      ) : rows.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          action={
            onResetFilters ? (
              <button
                type="button"
                onClick={onResetFilters}
                className="rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white transition hover:bg-burgundy-light"
              >
                Tampilkan semua data
              </button>
            ) : null
          }
        />
      ) : (
        <>
          {renderMobileCard ? (
            <div className="grid gap-3 md:hidden">
              {rows.map((row, idx) => (
                <div key={row[keyField] ?? idx}>{renderMobileCard(row)}</div>
              ))}
            </div>
          ) : null}

          <div
            className={`${
              renderMobileCard ? "hidden md:block" : "block"
            } overflow-x-auto rounded-2xl border border-paper-border bg-white shadow-sm`}
          >
            <table className="min-w-full divide-y divide-paper-border text-left text-sm">
              <thead className="bg-paper-soft/80 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                <tr>
                  {columns.map((col) => (
                    <th key={col.key} className={`px-4 py-3.5 ${col.headerClassName ?? ""}`}>
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-border/70">
                {rows.map((row, idx) => (
                  <tr key={row[keyField] ?? idx} className="transition hover:bg-paper-soft/40">
                    {columns.map((col) => (
                      <td key={col.key} className={`px-4 py-3.5 align-top ${col.cellClassName ?? ""}`}>
                        {col.render ? col.render(row) : row[col.key] ?? "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {meta && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-paper-border bg-white px-4 py-3 text-xs text-ink-muted">
          <span>
            Menampilkan halaman <strong className="text-ink">{page}</strong> dari{" "}
            <strong className="text-ink">{totalPages}</strong> ({total} total data)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => onPageChange?.(page - 1)}
              className="rounded-lg border border-paper-border px-3 py-1.5 font-bold text-ink transition hover:bg-paper-soft disabled:cursor-not-allowed disabled:opacity-40"
            >
              ← Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => onPageChange?.(page + 1)}
              className="rounded-lg border border-paper-border px-3 py-1.5 font-bold text-ink transition hover:bg-paper-soft disabled:cursor-not-allowed disabled:opacity-40"
            >
              Berikutnya →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
