import { useEffect, useState, useCallback } from "react";
import DataTable from "../components/DataTable";
import StatusBadge from "../components/StatusBadge";
import Modal from "../components/Modal";
import FormField, { inputClass } from "../components/FormField";
import { ErrorBanner, SuccessBanner } from "../components/StateViews";
import {
  api,
  buildQuery,
  DONATION_STATUS_OPTIONS,
  ensureArray,
  formatDateTime,
  formatRupiah,
  safeExternalHref,
} from "../lib/api";

export default function AdminDonations() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("PROOF_SUBMITTED");
  const [page, setPage] = useState(1);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [reason, setReason] = useState("");
  const [rejectError, setRejectError] = useState(null);

  const fetchDonations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery({ q, status, page, limit: 10 });
      const res = await api(`/admin/donations${qs}`);
      setRows(ensureArray(res.data));
      setMeta(res.meta ?? null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [q, status, page]);

  useEffect(() => {
    fetchDonations();
  }, [fetchDonations]);

  const handleVerify = async (don) => {
    setBusyId(don.id);
    setError(null);
    setSuccess("");
    try {
      await api(`/donations/${don.id}/verify`, { method: "POST" });
      setSuccess(
        `Donasi ${don.referenceCode} (${formatRupiah(don.amount)}) berhasil diverifikasi dalam transaksi multi-record.`
      );
      fetchDonations();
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
      await api(`/donations/${rejectTarget.id}/reject`, {
        method: "POST",
        body: { reason },
      });
      setSuccess(`Bukti donasi ${rejectTarget.referenceCode} ditolak.`);
      setRejectTarget(null);
      setReason("");
      fetchDonations();
    } catch (err) {
      setRejectError(err);
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    {
      key: "referenceCode",
      label: "Transaksi & Donatur",
      render: (r) => (
        <div className="text-xs">
          <p className="font-bold text-ink">{r.referenceCode}</p>
          <p className="text-ink-muted">
            {r.donor?.name ?? "Donatur"} • {r.campaign?.title ?? r.campaignId}
          </p>
          <p className="text-[11px] text-ink-muted">{formatDateTime(r.createdAt)}</p>
        </div>
      ),
    },
    {
      key: "amount",
      label: "Nominal & Alokasi",
      render: (r) => (
        <div className="text-xs">
          <p className="font-bold text-burgundy">{formatRupiah(r.amount)}</p>
          {Array.isArray(r.allocations) && r.allocations.length > 0 ? (
            <ul className="mt-1 space-y-0.5 text-[11px] text-ink-muted">
              {r.allocations.map((a, idx) => (
                <li key={a.id ?? idx}>
                  • {a.type}: {formatRupiah(a.amount)}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ),
    },
    {
      key: "proofUrl",
      label: "Bukti Transfer",
      render: (r) =>
        r.proofUrl ? (
          <a
            href={safeExternalHref(r.proofUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-burgundy underline"
          >
            Buka Bukti ↗
          </a>
        ) : (
          <span className="text-xs text-ink-muted">Belum diunggah</span>
        ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "actions",
      label: "Verifikasi Transaksi",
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
              {r.status === "VERIFIED" ? "Uji Verifikasi Lagi (409)" : "Verifikasi"}
            </button>
            {r.status === "PROOF_SUBMITTED" ? (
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
          Panel Admin • Domain Anggota C
        </p>
        <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink">
          Verifikasi Bukti Donasi
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Verifikasi bukti transfer menjalankan transaksi atomik (update status + audit log + rekalkulasi dana). Verifikasi ulang akan ditolak <strong>409 Conflict</strong>.
        </p>
      </div>

      <SuccessBanner message={success} onClose={() => setSuccess("")} />

      <DataTable
        searchValue={q}
        onSearchChange={(v) => {
          setQ(v);
          setPage(1);
        }}
        searchPlaceholder="Cari kode referensi atau nama donatur..."
        filters={
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter status donasi"
            className="max-w-full rounded-xl border border-paper-border bg-white px-3 py-2.5 text-sm text-ink"
          >
            <option value="">Semua Status</option>
            {DONATION_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label} ({opt.value})
              </option>
            ))}
          </select>
        }
        onResetFilters={() => {
          setQ("");
          setStatus("PROOF_SUBMITTED");
          setPage(1);
        }}
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        onRetry={fetchDonations}
        emptyTitle="Tidak ada antrean bukti donasi"
        emptyDescription="Ubah filter status untuk melihat donasi yang sudah VERIFIED atau REJECTED."
        meta={meta}
        onPageChange={setPage}
      />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Tolak Bukti Donasi"
        subtitle={rejectTarget ? `Referensi: ${rejectTarget.referenceCode}` : ""}
      >
        <ErrorBanner error={rejectError} className="mb-4" />
        <form noValidate onSubmit={handleReject} className="space-y-4">
          <FormField
            label="Alasan Penolakan"
            htmlFor="don-reject-reason"
            error={rejectError?.errors?.reason}
            requiredMark
          >
            <textarea
              id="don-reject-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Nominal bukti tidak sesuai atau gambar tidak terbaca"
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
              {busyId ? "Menolak..." : "Tolak Bukti"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
