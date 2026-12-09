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
  DONATION_STATUS_OPTIONS,
  ensureArray,
  formatDateTime,
  formatRupiah,
  safeExternalHref,
} from "../lib/api";

export default function MyDonations() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [proofTarget, setProofTarget] = useState(null);
  const [proofUrl, setProofUrl] = useState("");
  const [submittingProof, setSubmittingProof] = useState(false);
  const [proofError, setProofError] = useState(null);

  const fetchDonations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery({ q, status, sort, page, limit: 10 });
      const res = await api(`/my-donations${qs}`);
      setRows(ensureArray(res.data));
      setMeta(res.meta ?? null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [q, status, sort, page]);

  useEffect(() => {
    fetchDonations();
  }, [fetchDonations]);

  const handleUploadProof = async (e) => {
    e.preventDefault();
    if (!proofTarget) return;
    setSubmittingProof(true);
    setProofError(null);
    setSuccess("");
    try {
      await api(`/donations/${proofTarget.id}/proof`, {
        method: "POST",
        body: { proofUrl },
      });
      setSuccess(`Bukti transfer untuk ${proofTarget.referenceCode} berhasil dikirim.`);
      setProofTarget(null);
      setProofUrl("");
      fetchDonations();
    } catch (err) {
      setProofError(err);
    } finally {
      setSubmittingProof(false);
    }
  };

  const columns = [
    {
      key: "createdAt",
      label: "Tanggal",
      render: (r) => <span className="text-xs text-ink-muted">{formatDateTime(r.createdAt)}</span>,
    },
    {
      key: "campaign",
      label: "Kampanye & Referensi",
      render: (r) => (
        <div>
          <Link
            to={`/campaigns/${r.campaignId ?? r.campaign?.id}`}
            className="font-semibold text-ink hover:text-burgundy hover:underline"
          >
            {r.campaign?.title ?? r.campaignId}
          </Link>
          <p className="text-xs text-ink-muted">Ref: {r.referenceCode}</p>
        </div>
      ),
    },
    {
      key: "amount",
      label: "Nominal",
      render: (r) => (
        <div>
          <p className="font-bold text-burgundy">{formatRupiah(r.amount)}</p>
          {Array.isArray(r.allocations) && r.allocations.length > 0 ? (
            <p className="text-[11px] text-ink-muted">{r.allocations.length} pos alokasi</p>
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
      key: "actions",
      label: "Aksi",
      render: (r) => (
        <div className="flex flex-wrap gap-2">
          {r.status === "PENDING" ? (
            <button
              type="button"
              onClick={() => {
                setProofTarget(r);
                setProofUrl(r.proofUrl ?? "https://contoh.org/bukti-transfer.jpg");
                setProofError(null);
              }}
              className="rounded-lg bg-burgundy px-3 py-1.5 text-xs font-bold text-white hover:bg-burgundy-light"
            >
              Unggah Bukti
            </button>
          ) : r.proofUrl ? (
            <a
              href={safeExternalHref(r.proofUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-burgundy underline"
            >
              Lihat Bukti ↗
            </a>
          ) : (
            <span className="text-xs text-ink-muted">—</span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
            Portal Donatur
          </p>
          <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink">Riwayat Donasi Saya</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Pantau status verifikasi bukti donasi dan rincian alokasi transaksi Anda.
          </p>
        </div>
        <Link
          to="/campaigns"
          className="rounded-xl bg-burgundy px-4 py-2.5 text-xs font-bold text-white hover:bg-burgundy-light"
        >
          + Buat Donasi Baru
        </Link>
      </div>

      <SuccessBanner message={success} onClose={() => setSuccess("")} />

      <DataTable
        searchValue={q}
        onSearchChange={(v) => {
          setQ(v);
          setPage(1);
        }}
        searchPlaceholder="Cari kode referensi atau kampanye..."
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
                {opt.label}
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
        ]}
        onResetFilters={() => {
          setQ("");
          setStatus("");
          setSort("newest");
          setPage(1);
        }}
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        onRetry={fetchDonations}
        emptyTitle="Belum ada riwayat donasi"
        emptyDescription="Donasi yang Anda buat akan muncul di sini beserta status verifikasinya."
        meta={meta}
        onPageChange={setPage}
      />

      <Modal
        open={Boolean(proofTarget)}
        onClose={() => setProofTarget(null)}
        title="Unggah Bukti Transfer"
        subtitle={proofTarget ? `Referensi: ${proofTarget.referenceCode}` : ""}
      >
        <ErrorBanner error={proofError} className="mb-4" />
        <form noValidate onSubmit={handleUploadProof} className="space-y-4">
          <FormField
            label="URL Bukti Transfer"
            htmlFor="my-proof-url"
            error={proofError?.errors?.proofUrl}
            requiredMark
          >
            <input
              id="my-proof-url"
              type="text"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              className={inputClass(Boolean(proofError?.errors?.proofUrl))}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setProofTarget(null)}
              className="rounded-xl border border-paper-border px-4 py-2 text-xs font-bold text-ink"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submittingProof}
              className="rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
            >
              {submittingProof ? "Mengirim..." : "Kirim Bukti"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
