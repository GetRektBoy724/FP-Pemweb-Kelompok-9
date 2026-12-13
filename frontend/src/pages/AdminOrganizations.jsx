import { useEffect, useState, useCallback } from "react";
import DataTable from "../components/DataTable";
import StatusBadge from "../components/StatusBadge";
import Modal from "../components/Modal";
import FormField, { inputClass } from "../components/FormField";
import { ErrorBanner, SuccessBanner } from "../components/StateViews";
import { api, buildQuery, ensureArray, formatDate, ORG_STATUS_OPTIONS, safeExternalHref } from "../lib/api";

export default function AdminOrganizations() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [reason, setReason] = useState("");
  const [rejectError, setRejectError] = useState(null);

  const fetchOrgs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery({ q, status, page, limit: 10 });
      const res = await api(`/admin/organizations${qs}`);
      setRows(ensureArray(res.data));
      setMeta(res.meta ?? null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [q, status, page]);

  useEffect(() => {
    fetchOrgs();
  }, [fetchOrgs]);

  const handleVerify = async (org) => {
    setBusyId(org.id);
    setError(null);
    setSuccess("");
    try {
      await api(`/admin/organizations/${org.id}/verify`, { method: "POST" });
      setSuccess(`Organisasi "${org.name}" berhasil diverifikasi (VERIFIED).`);
      fetchOrgs();
    } catch (err) {
      setError(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    setRejectError(null);
    setSuccess("");
    try {
      await api(`/admin/organizations/${rejectTarget.id}/reject`, {
        method: "POST",
        body: { reason },
      });
      setSuccess(`Organisasi "${rejectTarget.name}" ditolak (REJECTED).`);
      setRejectTarget(null);
      setReason("");
      fetchOrgs();
    } catch (err) {
      setRejectError(err);
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    {
      key: "name",
      label: "Organisasi",
      render: (r) => (
        <div className="max-w-xs">
          <p className="font-bold text-ink">{r.name}</p>
          <p className="mt-0.5 text-xs text-ink-muted line-clamp-2">{r.description}</p>
          {r.documentUrl ? (
            <a
              href={safeExternalHref(r.documentUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-block text-xs font-bold text-burgundy underline"
            >
              Lihat Dokumen ↗
            </a>
          ) : null}
        </div>
      ),
    },
    {
      key: "owner",
      label: "Pemilik Akun",
      render: (r) => (
        <div className="text-xs">
          <p className="font-semibold text-ink">{r.owner?.name ?? "—"}</p>
          <p className="text-ink-muted">{r.owner?.email}</p>
        </div>
      ),
    },
    {
      key: "verificationStatus",
      label: "Status",
      render: (r) => <StatusBadge status={r.verificationStatus} />,
    },
    {
      key: "createdAt",
      label: "Terdaftar",
      render: (r) => <span className="text-xs text-ink-muted">{formatDate(r.createdAt)}</span>,
    },
    {
      key: "actions",
      label: "Keputusan Admin",
      render: (r) => {
        const busy = busyId === r.id;
        return (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleVerify(r)}
              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              Verifikasi
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setRejectTarget(r);
                setReason("");
                setRejectError(null);
              }}
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              Tolak
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
          Panel Admin • Verifikasi Organisasi
        </p>
        <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink">Verifikasi Organisasi</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Tinjau pendaftaran organisasi. Verifikasi atau penolakan otomatis menulis jejak audit.
        </p>
      </div>

      <SuccessBanner message={success} onClose={() => setSuccess("")} />

      <DataTable
        searchValue={q}
        onSearchChange={(v) => {
          setQ(v);
          setPage(1);
        }}
        searchPlaceholder="Cari nama organisasi..."
        filters={
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter status organisasi"
            className="max-w-full rounded-xl border border-paper-border bg-white px-3 py-2.5 text-sm text-ink"
          >
            <option value="">Semua Status</option>
            {ORG_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        }
        onResetFilters={() => {
          setQ("");
          setStatus("");
          setPage(1);
        }}
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        onRetry={fetchOrgs}
        emptyTitle="Tidak ada organisasi ditemukan"
        meta={meta}
        onPageChange={setPage}
      />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Tolak Verifikasi Organisasi"
        subtitle={rejectTarget ? rejectTarget.name : ""}
      >
        <ErrorBanner error={rejectError} className="mb-4" />
        <form noValidate onSubmit={handleReject} className="space-y-4">
          <FormField
            label="Alasan Penolakan (Wajib)"
            htmlFor="org-reject-reason"
            error={rejectError?.errors?.reason}
            hint="Minimal 5 karakter (divalidasi backend)."
            requiredMark
          >
            <textarea
              id="org-reject-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Jelaskan alasan penolakan..."
              className={inputClass(Boolean(rejectError?.errors?.reason))}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="rounded-xl border border-paper-border px-4 py-2 text-xs font-bold text-ink"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={Boolean(busyId)}
              className="rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {busyId ? "Menolak..." : "Tolak Organisasi"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
