import { useEffect, useState, useCallback } from "react";
import StatusBadge from "../components/StatusBadge";
import { inputClass } from "../components/FormField";
import { ErrorBanner, EmptyState, LoadingState } from "../components/StateViews";
import { api, buildQuery, ensureArray, formatDateTime } from "../lib/api";

export default function AdminAudit() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [page, setPage] = useState(1);

  const fetchLogs = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const qs = buildQuery({ q, action, entityType, dari, sampai, page, limit: 15 });
      const res = await api(`/admin/audit${qs}`);
      setRows(ensureArray(res.data)); setMeta(res.meta ?? null);
    } catch (err) { setError(err); }
    finally { setLoading(false); }
  }, [q, action, entityType, dari, sampai, page]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);


  return (
    <div className="space-y-6">
      <header>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">Panel Admin • Transparansi Sistem</p>
        <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink">Audit Log Aktivitas</h1>
        <p className="mt-1 text-sm text-ink-muted">Linimasa aktivitas mencatat aktor, tindakan, waktu, dan objek yang berubah. Data berasal langsung dari audit log backend.</p>
      </header>

      <section aria-label="Filter audit log" className="flex flex-col gap-3 rounded-2xl border border-paper-border bg-white p-4 shadow-sm">
        <label className="sr-only" htmlFor="audit-search">Cari detail aktivitas</label>
        <input id="audit-search" type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Cari isi detail log..." className={inputClass(false)} />
        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="audit-action">Filter aksi</label><input id="audit-action" type="search" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} placeholder="Aksi (mis. ORG_VERIFY)" className={`${inputClass(false)} w-44`} />
          <label className="sr-only" htmlFor="audit-entity">Filter entitas</label><select id="audit-entity" value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }} className="rounded-xl border border-paper-border bg-white px-3 py-2 text-sm text-ink"><option value="">Semua Entitas</option><option value="ORGANIZATION">ORGANIZATION</option><option value="CAMPAIGN">CAMPAIGN</option><option value="DONATION">DONATION</option><option value="SYSTEM">SYSTEM</option></select>
          <label className="sr-only" htmlFor="audit-from">Dari tanggal</label><input id="audit-from" type="date" value={dari} onChange={(e) => { setDari(e.target.value); setPage(1); }} className="rounded-xl border border-paper-border bg-white px-3 py-2 text-sm text-ink" />
          <label className="sr-only" htmlFor="audit-to">Sampai tanggal</label><input id="audit-to" type="date" value={sampai} onChange={(e) => { setSampai(e.target.value); setPage(1); }} className="rounded-xl border border-paper-border bg-white px-3 py-2 text-sm text-ink" />
          <button type="button" onClick={() => { setQ(""); setAction(""); setEntityType(""); setDari(""); setSampai(""); setPage(1); }} className="min-h-10 rounded-xl border border-paper-border bg-paper-soft px-4 py-2 text-xs font-bold text-ink-muted">Reset Filter</button>
        </div>
      </section>
      <ErrorBanner error={error} onRetry={fetchLogs} />
      {loading ? <LoadingState message="Memuat riwayat aktivitas..." /> : null}
      {!loading && !error && rows.length === 0 ? <EmptyState title="Tidak ada log audit yang cocok" description="Coba ubah kata kunci atau filter aktivitas." /> : null}

      {!loading && !error && rows.length > 0 ? (
        <section aria-label="Linimasa aktivitas audit" className="rounded-2xl border border-paper-border bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3"><h2 className="font-serif text-xl font-bold text-ink">Linimasa Aktivitas</h2><span className="text-xs text-ink-muted">{meta?.total ?? rows.length} aktivitas</span></div>
          <ol className="space-y-0">{rows.map((row) => <AuditTimelineItem key={row.id} row={row} />)}</ol>
        </section>
      ) : null}
      {meta && !loading ? (
        <nav aria-label="Navigasi halaman audit log" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-paper-border bg-white px-4 py-3 text-xs text-ink-muted">
          <span>Halaman <strong className="text-ink">{meta.page}</strong> dari <strong className="text-ink">{meta.totalPages}</strong> ({meta.total} aktivitas)</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="min-h-10 rounded-lg border border-paper-border px-3 py-1.5 font-bold text-ink disabled:opacity-40">← Sebelumnya</button>
            <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((current) => current + 1)} className="min-h-10 rounded-lg border border-paper-border px-3 py-1.5 font-bold text-ink disabled:opacity-40">Berikutnya →</button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}

function AuditTimelineItem({ row }) {
  return (
    <li className="relative border-l-2 border-paper-border pb-6 pl-6 last:border-l-transparent last:pb-0">
      <span aria-hidden="true" className="absolute -left-[7px] top-1 h-3 w-3 rounded-full border-2 border-white bg-burgundy shadow" />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0"><p className="font-semibold text-ink">{row.actor?.name ?? row.actorId ?? "Pengguna tidak diketahui"}</p><p className="text-xs text-ink-muted">{row.actor?.email ?? ""}{row.actor?.role ? ` • ${row.actor.role}` : ""}</p></div>
        <time dateTime={row.createdAt} className="text-xs text-ink-muted">{formatDateTime(row.createdAt)}</time>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2"><StatusBadge status="AUDIT" label={row.action} /><span className="rounded-lg bg-paper-soft px-2 py-1 text-[11px] font-semibold text-ink">{row.entityType}</span><span className="break-all font-mono text-[11px] text-ink-muted">{row.entityId}</span></div>
      {row.detail ? <p className="mt-2 text-sm leading-6 text-ink-muted">{row.detail}</p> : null}
    </li>
  );
}
