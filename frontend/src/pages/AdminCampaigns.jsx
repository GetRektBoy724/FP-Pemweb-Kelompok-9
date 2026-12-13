import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import DataTable from "../components/DataTable";
import StatusBadge from "../components/StatusBadge";
import Modal from "../components/Modal";
import FormField, { inputClass } from "../components/FormField";
import { ErrorBanner, SuccessBanner } from "../components/StateViews";
import {
  api,
  buildQuery,
  CAMPAIGN_STATUS_OPTIONS,
  CATEGORY_LABELS,
  ensureArray,
  formatDate,
  formatRupiah,
} from "../lib/api";

export default function AdminCampaigns() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("SUBMITTED,UNDER_REVIEW");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [reason, setReason] = useState("");
  const [rejectError, setRejectError] = useState(null);

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery({ q, status, sort, page, limit: 10 });
      const res = await api(`/campaigns${qs}`);
      setRows(ensureArray(res.data));
      setMeta(res.meta ?? null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [q, status, sort, page]);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  const runAction = async (camp, action) => {
    setBusyId(camp.id);
    setError(null);
    setSuccess("");
    try {
      await api(`/campaigns/${camp.id}/${action}`, { method: "POST" });
      setSuccess(`Aksi "${action}" untuk "${camp.title}" berhasil dijalankan.`);
      fetchCampaigns();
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
      await api(`/campaigns/${rejectTarget.id}/reject`, {
        method: "POST",
        body: { reason },
      });
      setSuccess(`Kampanye "${rejectTarget.title}" ditolak (REJECTED).`);
      setRejectTarget(null);
      setReason("");
      fetchCampaigns();
    } catch (err) {
      setRejectError(err);
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    {
      key: "title",
      label: "Kampanye & Organisasi",
      render: (r) => (
        <div className="max-w-xs">
          <Link to={`/campaigns/${r.id}`} className="font-bold text-ink hover:text-burgundy hover:underline">
            {r.title}
          </Link>
          <p className="mt-0.5 text-xs text-ink-muted">
            {r.organization?.name ?? "—"} ({r.organization?.verificationStatus ?? "—"})
          </p>
          <p className="text-[11px] text-ink-muted">
            {CATEGORY_LABELS[r.category] ?? r.category} • Isu: {r.issue?.title ?? "—"}
          </p>
          {r.rejectionReason ? (
            <p className="mt-1 rounded bg-red-50 px-2 py-0.5 text-[11px] text-red-800">
              Alasan: {r.rejectionReason}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "target",
      label: "Target & Periode",
      render: (r) => (
        <div className="text-xs">
          <p className="font-bold text-burgundy">{formatRupiah(r.targetAmount)}</p>
          <p className="text-ink-muted">
            {formatDate(r.startAt)} – {formatDate(r.endAt)}
          </p>
        </div>
      ),
    },
    {
      key: "actions",
      label: "Moderasi Admin",
      render: (r) => {
        const busy = busyId === r.id;
        return (
          <div className="flex flex-wrap gap-1.5">
            {r.status === "SUBMITTED" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction(r, "review")}
                className="rounded-lg bg-amber-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-50"
              >
                Mulai Review
              </button>
            ) : null}
            {r.status === "UNDER_REVIEW" ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction(r, "approve")}
                  className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  Setujui & Publikasikan
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setRejectTarget(r);
                    setReason("");
                    setRejectError(null);
                  }}
                  className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                >
                  Tolak
                </button>
              </>
            ) : null}
            {r.status === "PUBLISHED" ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction(r, "approve")}
                  title="Uji negative case: approve ulang harus mengembalikan 409 Conflict"
                  className="rounded-lg border border-paper-border bg-paper-soft px-2.5 py-1.5 text-[11px] font-bold text-ink-muted hover:text-ink"
                >
                  Uji Approve Lagi (409)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction(r, "close")}
                  className="rounded-lg border border-stone-300 bg-stone-100 px-2.5 py-1.5 text-xs font-bold text-stone-800"
                >
                  Tutup
                </button>
              </>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
          Panel Admin • Moderasi Kampanye
        </p>
        <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink">Moderasi Kampanye</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Tinjau pengajuan kampanye (SUBMITTED → UNDER_REVIEW → PUBLISHED atau REJECTED dengan alasan wajib).
        </p>
      </div>

      <SuccessBanner message={success} onClose={() => setSuccess("")} />

      <DataTable
        searchValue={q}
        onSearchChange={(v) => {
          setQ(v);
          setPage(1);
        }}
        searchPlaceholder="Cari judul kampanye..."
        filters={
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter status moderasi"
            className="max-w-full rounded-xl border border-paper-border bg-white px-3 py-2.5 text-sm text-ink"
          >
            <option value="SUBMITTED,UNDER_REVIEW">Antrean Review (SUBMITTED & UNDER_REVIEW)</option>
            <option value="DRAFT,SUBMITTED,UNDER_REVIEW,PUBLISHED,REJECTED,WITHDRAWN,CLOSED">
              Semua Status
            </option>
            {CAMPAIGN_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label} ({opt.value})
              </option>
            ))}
          </select>
        }
        sortValue={sort}
        onSortChange={(v) => {
          setSort(v);
          setPage(1);
        }}
        sortOptions={[
          { value: "newest", label: "Terbaru" },
          { value: "oldest", label: "Terlama" },
          { value: "target_desc", label: "Target Terbesar" },
        ]}
        onResetFilters={() => {
          setQ("");
          setStatus("SUBMITTED,UNDER_REVIEW");
          setSort("newest");
          setPage(1);
        }}
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        onRetry={fetchCampaigns}
        emptyTitle="Antrean moderasi kosong"
        emptyDescription="Ubah filter status untuk melihat kampanye dengan status lainnya."
        meta={meta}
        onPageChange={setPage}
      />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Tolak Kampanye"
        subtitle={rejectTarget ? rejectTarget.title : ""}
      >
        <ErrorBanner error={rejectError} className="mb-4" />
        <form noValidate onSubmit={handleReject} className="space-y-4">
          <FormField
            label="Alasan Penolakan (Wajib)"
            htmlFor="camp-reject-reason"
            error={rejectError?.errors?.reason}
            hint="Minimal 5 karakter (menolak tanpa alasan harus mengembalikan 422)."
            requiredMark
          >
            <textarea
              id="camp-reject-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Catatan perbaikan untuk organisasi..."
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
              {busyId ? "Menolak..." : "Tolak Kampanye"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
