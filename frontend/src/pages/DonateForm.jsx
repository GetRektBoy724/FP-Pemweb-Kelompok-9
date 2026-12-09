import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import StatusBadge from "../components/StatusBadge";
import FormField, { inputClass } from "../components/FormField";
import { ErrorBanner, LoadingState, SuccessBanner } from "../components/StateViews";
import { api, CATEGORY_OPTIONS, formatRupiah } from "../lib/api";

function makeRefCode() {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `TRF-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${rand}`;
}

export default function DonateForm() {
  const { id: campaignId } = useParams();
  const [campaign, setCampaign] = useState(null);
  const [loadingCamp, setLoadingCamp] = useState(true);
  const [campError, setCampError] = useState(null);

  const [amount, setAmount] = useState("100000");
  const [referenceCode, setReferenceCode] = useState(makeRefCode);
  const [useAllocations, setUseAllocations] = useState(false);
  const [allocations, setAllocations] = useState([
    { type: "WILDLIFE", amount: "100000", note: "" },
  ]);

  const [createdDonation, setCreatedDonation] = useState(null);
  const [proofUrl, setProofUrl] = useState("https://contoh.org/bukti-transfer.jpg");
  const [submitting, setSubmitting] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");

  useEffect(() => {
    setLoadingCamp(true);
    api(`/campaigns/${encodeURIComponent(campaignId)}`)
      .then((res) => setCampaign(res.data ?? null))
      .catch((err) => setCampError(err))
      .finally(() => setLoadingCamp(false));
  }, [campaignId]);

  const addAllocationRow = () => {
    setAllocations((prev) => [...prev, { type: "COMMUNITY", amount: "", note: "" }]);
  };

  const updateAllocation = (idx, field, val) => {
    setAllocations((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const removeAllocation = (idx) => {
    setAllocations((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreateDonation = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess("");
    try {
      const payload = {
        campaignId,
        amount: amount === "" ? "" : Number.isNaN(Number(amount)) ? amount : Number(amount),
        referenceCode,
        ...(useAllocations
          ? {
              allocations: allocations.map((a) => ({
                type: a.type,
                amount: a.amount === "" ? "" : Number.isNaN(Number(a.amount)) ? a.amount : Number(a.amount),
                note: a.note,
              })),
            }
          : {}),
      };
      const res = await api("/donations", { method: "POST", body: payload });
      setCreatedDonation(res.data);
      setSuccess("Donasi simulasi berhasil dibuat (PENDING). Lanjutkan dengan mengunggah bukti transfer.");
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    if (!createdDonation?.id) return;
    setUploadingProof(true);
    setError(null);
    setSuccess("");
    try {
      const res = await api(`/donations/${createdDonation.id}/proof`, {
        method: "POST",
        body: { proofUrl },
      });
      setCreatedDonation(res.data ?? { ...createdDonation, status: "PROOF_SUBMITTED", proofUrl });
      setSuccess("Bukti transfer berhasil dikirim (PROOF_SUBMITTED) dan masuk antrean verifikasi admin.");
    } catch (err) {
      setError(err);
    } finally {
      setUploadingProof(false);
    }
  };

  if (loadingCamp) {
    return <LoadingState message="Memuat informasi kampanye..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/campaigns/${campaignId}`} className="text-xs font-bold text-burgundy hover:underline">
            ← Kembali ke Detail Kampanye
          </Link>
          <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink">Form Donasi Simulasi</h1>
        </div>
        {campaign ? <StatusBadge status={campaign.status} /> : null}
      </div>

      <ErrorBanner error={campError} />

      {campaign ? (
        <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-burgundy">
            Kampanye Tujuan
          </p>
          <p className="mt-1 font-serif text-xl font-bold text-ink">{campaign.title}</p>
          <p className="mt-1 text-xs text-ink-muted">
            Penyelenggara: <strong>{campaign.organization?.name}</strong> • Terkumpul{" "}
            <strong>{formatRupiah(campaign.raisedAmount ?? 0)}</strong> dari{" "}
            <strong>{formatRupiah(campaign.targetAmount)}</strong>
          </p>
        </div>
      ) : null}

      <ErrorBanner error={error} />
      <SuccessBanner message={success} />

      {/* Langkah 1: Buat Donasi */}
      <section className="rounded-3xl border border-paper-border bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-burgundy">
              Langkah 1 • Buat Transaksi Donasi
            </p>
            <h2 className="mt-0.5 font-serif text-xl font-bold text-ink">
              Nominal & Rincian Alokasi (Induk–Detail)
            </h2>
          </div>
          {createdDonation ? <StatusBadge status={createdDonation.status} /> : null}
        </div>

        <form noValidate onSubmit={handleCreateDonation} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Nominal Donasi (Rp)"
              htmlFor="donate-amount"
              error={error?.errors?.amount}
              hint="Simulasi transfer — nominal divalidasi backend."
              requiredMark
            >
              <input
                id="donate-amount"
                type="text"
                value={amount}
                disabled={Boolean(createdDonation)}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Contoh: 250000"
                className={inputClass(Boolean(error?.errors?.amount))}
              />
            </FormField>

            <FormField
              label="Kode Referensi Transfer"
              htmlFor="donate-ref"
              error={error?.errors?.referenceCode}
              hint="Harus unik (duplikat akan ditolak 409 oleh backend)."
              requiredMark
            >
              <div className="flex gap-2">
                <input
                  id="donate-ref"
                  type="text"
                  value={referenceCode}
                  disabled={Boolean(createdDonation)}
                  onChange={(e) => setReferenceCode(e.target.value)}
                  className={inputClass(Boolean(error?.errors?.referenceCode))}
                />
                {!createdDonation ? (
                  <button
                    type="button"
                    onClick={() => setReferenceCode(makeRefCode())}
                    className="rounded-xl border border-paper-border bg-paper-soft px-3 text-xs font-bold text-ink"
                  >
                    Acak
                  </button>
                ) : null}
              </div>
            </FormField>
          </div>

          <div className="rounded-2xl border border-paper-border bg-paper-soft/50 p-4">
            <label className="flex items-center gap-2.5 text-sm font-bold text-ink">
              <input
                type="checkbox"
                checked={useAllocations}
                disabled={Boolean(createdDonation)}
                onChange={(e) => setUseAllocations(e.target.checked)}
                className="h-4 w-4 accent-burgundy"
              />
              Aktifkan rincian alokasi dana (DonationAllocation — relasi induk–detail)
            </label>
            <p className="mt-1 text-xs text-ink-muted">
              Jika diaktifkan, total nominal alokasi tidak boleh melebihi nominal donasi (aturan R2 backend).
            </p>

            {useAllocations ? (
              <div className="mt-4 space-y-3">
                {allocations.map((row, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_1.4fr_auto]">
                    <select
                      value={row.type}
                      disabled={Boolean(createdDonation)}
                      onChange={(e) => updateAllocation(idx, "type", e.target.value)}
                      className={inputClass(false)}
                    >
                      {CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={row.amount}
                      disabled={Boolean(createdDonation)}
                      onChange={(e) => updateAllocation(idx, "amount", e.target.value)}
                      placeholder="Nominal pos"
                      className={inputClass(false)}
                    />
                    <input
                      type="text"
                      value={row.note}
                      disabled={Boolean(createdDonation)}
                      onChange={(e) => updateAllocation(idx, "note", e.target.value)}
                      placeholder="Catatan (opsional)"
                      className={inputClass(false)}
                    />
                    {!createdDonation && allocations.length > 1 ? (
                      <button
                        type="button"
                        onClick={() => removeAllocation(idx)}
                        className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700"
                      >
                        Hapus
                      </button>
                    ) : null}
                  </div>
                ))}
                {!createdDonation ? (
                  <button
                    type="button"
                    onClick={addAllocationRow}
                    className="rounded-xl border border-paper-border bg-white px-3.5 py-2 text-xs font-bold text-burgundy"
                  >
                    + Tambah Pos Alokasi
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {!createdDonation ? (
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-burgundy px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-burgundy-light disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Menyimpan donasi..." : "Buat Donasi (PENDING)"}
            </button>
          ) : null}
        </form>
      </section>

      {/* Langkah 2: Unggah Bukti */}
      {createdDonation ? (
        <section className="rounded-3xl border border-paper-border bg-white p-6 shadow-sm">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-burgundy">
            Langkah 2 • Unggah Bukti Transfer (Simulasi)
          </p>
          <h2 className="mt-0.5 font-serif text-xl font-bold text-ink">
            Kirim Bukti untuk Verifikasi Admin
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            ID Donasi: <code>{createdDonation.id}</code> • Referensi:{" "}
            <strong>{createdDonation.referenceCode}</strong>
          </p>

          <form noValidate onSubmit={handleSubmitProof} className="mt-4 space-y-4">
            <FormField
              label="URL Bukti Transfer (Simulasi)"
              htmlFor="proof-url"
              error={error?.errors?.proofUrl}
              hint="Masukkan URL gambar/dokumen bukti transfer (contoh: https://... atau /uploads/...)."
              requiredMark
            >
              <input
                id="proof-url"
                type="text"
                value={proofUrl}
                onChange={(e) => setProofUrl(e.target.value)}
                className={inputClass(Boolean(error?.errors?.proofUrl))}
              />
            </FormField>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={uploadingProof || createdDonation.status === "PROOF_SUBMITTED"}
                className="rounded-xl bg-burgundy px-5 py-2.5 text-sm font-bold text-white transition hover:bg-burgundy-light disabled:cursor-not-allowed disabled:opacity-60"
              >
                {uploadingProof ? "Mengirim bukti..." : "Kirim Bukti (PROOF_SUBMITTED)"}
              </button>
              <Link
                to="/my-donations"
                className="rounded-xl border border-paper-border px-5 py-2.5 text-sm font-bold text-ink hover:bg-paper-soft"
              >
                Lihat Riwayat Donasi Saya →
              </Link>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
