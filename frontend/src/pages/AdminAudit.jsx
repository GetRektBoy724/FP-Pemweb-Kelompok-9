import { useEffect, useState, useCallback } from "react";
import DataTable from "../components/DataTable";
import StatusBadge from "../components/StatusBadge";
import { inputClass } from "../components/FormField";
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
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery({ q, action, entityType, dari, sampai, page, limit: 15 });
      const res = await api(`/admin/audit${qs}`);
      setRows(ensureArray(res.data));
      setMeta(res.meta ?? null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [q, action, entityType, dari, sampai, page]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const columns = [
    {
      key: "createdAt",
      label: "Waktu",
      render: (r) => (
        <span className="whitespace-nowrap text-xs text-ink-muted">
          {formatDateTime(r.createdAt)}
        </span>
      ),
    },
    {
      key: "actor",
      label: "Aktor",
      render: (r) => (
        <div className="text-xs">
          <p className="font-bold text-ink">{r.actor?.name ?? r.actorId}</p>
          <p className="text-ink-muted">
            {r.actor?.email ?? ""} {r.actor?.role ? `(${r.actor.role})` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "action",
      label: "Aksi",
      render: (r) => <StatusBadge status="AUDIT" label={r.action} />,
    },
    {
      key: "entity",
      label: "Entitas",
      render: (r) => (
        <div className="text-xs">
          <p className="font-semibold text-ink">{r.entityType}</p>
          <p className="font-mono text-[11px] text-ink-muted">{r.entityId}</p>
        </div>
      ),
    },
    {
      key: "detail",
      label: "Detail Aktivitas",
      render: (r) => <p className="max-w-md text-xs text-ink">{r.detail}</p>,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
          Panel Admin • Transparansi Sistem
        </p>
        <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink">Audit Log Aktivitas</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Mencatat siapa melakukan tindakan apa dan kapan untuk organisasi, kampanye, donasi, dan transaksi sistem.
        </p>
      </div>

      <DataTable
        searchValue={q}
        onSearchChange={(v) => {
          setQ(v);
          setPage(1);
        }}
        searchPlaceholder="Cari isi detail log..."
        filters={
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPage(1);
              }}
              placeholder="Aksi (mis. ORG_VERIFY)"
              className={`${inputClass(false)} w-44`}
            />
            <select
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPage(1);
              }}
              aria-label="Filter tipe entitas"
              className="rounded-xl border border-paper-border bg-white px-3 py-2 text-sm text-ink"
            >
              <option value="">Semua Entitas</option>
              <option value="ORGANIZATION">ORGANIZATION</option>
              <option value="CAMPAIGN">CAMPAIGN</option>
              <option value="DONATION">DONATION</option>
              <option value="SYSTEM">SYSTEM</option>
            </select>
            <input
              type="date"
              value={dari}
              onChange={(e) => {
                setDari(e.target.value);
                setPage(1);
              }}
              aria-label="Dari tanggal"
              className="rounded-xl border border-paper-border bg-white px-3 py-2 text-sm text-ink"
            />
            <input
              type="date"
              value={sampai}
              onChange={(e) => {
                setSampai(e.target.value);
                setPage(1);
              }}
              aria-label="Sampai tanggal"
              className="rounded-xl border border-paper-border bg-white px-3 py-2 text-sm text-ink"
            />
          </div>
        }
        onResetFilters={() => {
          setQ("");
          setAction("");
          setEntityType("");
          setDari("");
          setSampai("");
          setPage(1);
        }}
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        onRetry={fetchLogs}
        emptyTitle="Tidak ada log audit yang cocok"
        meta={meta}
        onPageChange={setPage}
      />
    </div>
  );
}
