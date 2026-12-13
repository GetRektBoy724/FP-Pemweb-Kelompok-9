import { useEffect, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import FormField, { inputClass } from "../components/FormField";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorBanner, LoadingState, SuccessBanner } from "../components/StateViews";
import { api, CAMPAIGN_LABELS, ensureArray, formatDate, formatRupiah, safeExternalHref, toDateInputValue } from "../lib/api";

export default function OrgReports() {
  const { id: routeCampaignId } = useParams();
  const [campaigns, setCampaigns] = useState([]);
  const [selectedId, setSelectedId] = useState(routeCampaignId ?? "");
  const [reports, setReports] = useState([]);
  const [loadingCamps, setLoadingCamps] = useState(true);
  const [loadingReports, setLoadingReports] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");

  const [amount, setAmount] = useState("");
  const [purpose, setPurpose] = useState("");
  const [recipientOrPartner, setRecipientOrPartner] = useState("");
  const [reportDate, setReportDate] = useState(toDateInputValue(new Date()));
  const [evidenceUrl, setEvidenceUrl] = useState("https://contoh.org/bukti-penyaluran.jpg");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoadingCamps(true);
    api("/campaigns?mine=true&limit=100")
      .then((res) => {
        const list = ensureArray(res.data);
        setCampaigns(list);
        if (!routeCampaignId && list.length > 0) {
          setSelectedId(list[0].id);
        }
      })
      .catch((err) => setError(err))
      .finally(() => setLoadingCamps(false));
  }, [routeCampaignId]);

  const fetchReports = useCallback(async () => {
    if (!selectedId) {
      setReports([]);
      return;
    }
    setLoadingReports(true);
    setError(null);
    try {
      const res = await api(`/campaigns/${encodeURIComponent(selectedId)}/reports`);
      setReports(ensureArray(res.data));
    } catch (err) {
      setError(err);
    } finally {
      setLoadingReports(false);
    }
  }, [selectedId]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleCreateReport = async (e) => {
    e.preventDefault();
    if (!selectedId) return;
    setSubmitting(true);
    setError(null);
    setSuccess("");
    try {
      await api(`/campaigns/${encodeURIComponent(selectedId)}/reports`, {
        method: "POST",
        body: {
          amount: amount === "" ? "" : Number.isNaN(Number(amount)) ? amount : Number(amount),
          purpose,
          recipientOrPartner,
          reportDate,
          ...(evidenceUrl.trim() ? { evidenceUrl } : {}),
        },
      });
      setSuccess("Laporan penyaluran berhasil ditambahkan.");
      setAmount("");
      setPurpose("");
      setRecipientOrPartner("");
      fetchReports();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCampaign = campaigns.find((c) => c.id === selectedId);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
          Portal Organisasi • Pilar IMPACT
        </p>
        <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink">Laporan Penyaluran Dana</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Catat penggunaan dana terverifikasi pada kampanye PUBLISHED atau CLOSED beserta mitra penerima dan bukti.
        </p>
      </div>

      <div className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
        <FormField label="Pilih Kampanye Organisasi" htmlFor="rep-camp-select">
          {loadingCamps ? (
            <p className="text-xs text-ink-muted">Memuat daftar kampanye...</p>
          ) : (
            <select
              id="rep-camp-select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className={inputClass(false)}
            >
              <option value="">-- Pilih Kampanye --</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({CAMPAIGN_LABELS[c.status] ?? c.status})
                </option>
              ))}
            </select>
          )}
        </FormField>

        {selectedCampaign ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
            <StatusBadge status={selectedCampaign.status} />
            <span>
              Dana Terkumpul: <strong className="text-burgundy">{formatRupiah(selectedCampaign.raisedAmount ?? 0)}</strong>
            </span>
          </div>
        ) : null}
      </div>

      <ErrorBanner error={error} onRetry={fetchReports} />
      <SuccessBanner message={success} onClose={() => setSuccess("")} />

      {selectedId ? (
        <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <section className="rounded-3xl border border-paper-border bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl font-bold text-ink">Tambah Laporan Penyaluran</h2>
            <form noValidate onSubmit={handleCreateReport} className="mt-4 space-y-4">
              <FormField label="Nominal Disalurkan (Rp)" htmlFor="rep-amount" error={error?.errors?.amount} requiredMark>
                <input
                  id="rep-amount"
                  type="text"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Contoh: 5000000"
                  className={inputClass(Boolean(error?.errors?.amount))}
                />
              </FormField>

              <FormField label="Tujuan Penyaluran" htmlFor="rep-purpose" error={error?.errors?.purpose} requiredMark>
                <input
                  id="rep-purpose"
                  type="text"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Contoh: Pembelian logistik dan pakan satwa"
                  className={inputClass(Boolean(error?.errors?.purpose))}
                />
              </FormField>

              <FormField label="Mitra / Penerima Manfaat" htmlFor="rep-partner" error={error?.errors?.recipientOrPartner} requiredMark>
                <input
                  id="rep-partner"
                  type="text"
                  value={recipientOrPartner}
                  onChange={(e) => setRecipientOrPartner(e.target.value)}
                  placeholder="Contoh: Posko Relawan Kalimantan"
                  className={inputClass(Boolean(error?.errors?.recipientOrPartner))}
                />
              </FormField>

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Tanggal Penyaluran" htmlFor="rep-date" error={error?.errors?.reportDate} requiredMark>
                  <input
                    id="rep-date"
                    type="date"
                    value={reportDate}
                    onChange={(e) => setReportDate(e.target.value)}
                    className={inputClass(Boolean(error?.errors?.reportDate))}
                  />
                </FormField>
                <FormField label="URL Bukti Penyaluran" htmlFor="rep-evidence" error={error?.errors?.evidenceUrl}>
                  <input
                    id="rep-evidence"
                    type="text"
                    value={evidenceUrl}
                    onChange={(e) => setEvidenceUrl(e.target.value)}
                    className={inputClass(Boolean(error?.errors?.evidenceUrl))}
                  />
                </FormField>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-burgundy px-5 py-3 text-sm font-bold text-white hover:bg-burgundy-light disabled:opacity-60"
              >
                {submitting ? "Menyimpan laporan..." : "Publikasikan Laporan Penyaluran"}
              </button>
            </form>
          </section>

          <section className="rounded-3xl border border-paper-border bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl font-bold text-ink">
              Riwayat Penyaluran ({reports.length})
            </h2>
            <div className="mt-4">
              {loadingReports ? (
                <LoadingState />
              ) : reports.length === 0 ? (
                <EmptyState
                  title="Belum ada laporan penyaluran"
                  description="Tambahkan laporan penyaluran di formulir sebelah kiri untuk kampanye ini."
                />
              ) : (
                <div className="space-y-3">
                  {reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="rounded-2xl border border-paper-border bg-paper-soft/50 p-4 text-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-bold text-ink">{rep.purpose}</p>
                        <span className="font-extrabold text-burgundy">
                          {formatRupiah(rep.amount)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-muted">
                        Mitra: <strong>{rep.recipientOrPartner}</strong> • {formatDate(rep.reportDate)}
                      </p>
                      {rep.evidenceUrl ? (
                        <a
                          href={safeExternalHref(rep.evidenceUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-block text-xs font-bold text-burgundy underline"
                        >
                          Lihat Bukti Penyaluran ↗
                        </a>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
