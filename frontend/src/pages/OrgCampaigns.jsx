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
  CATEGORY_OPTIONS,
  ensureArray,
  formatDate,
  formatRupiah,
  toDateInputValue,
} from "../lib/api";

const EMPTY_FORM = {
  issueId: "",
  title: "",
  description: "",
  category: "WILDLIFE",
  targetAmount: "",
  startAt: toDateInputValue(new Date()),
  endAt: toDateInputValue(new Date(Date.now() + 30 * 86400000)),
};

export default function OrgCampaigns() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [issuesOptions, setIssuesOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");
  const [actionBusyId, setActionBusyId] = useState(null);

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  // Dropdown pilihan isu dari backend
  useEffect(() => {
    api("/issues?limit=100")
      .then((res) => setIssuesOptions(ensureArray(res.data)))
      .catch(() => setIssuesOptions([]));
  }, []);

  const fetchMine = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQuery({ mine: "true", q, status, sort, page, limit: 10 });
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
    fetchMine();
  }, [fetchMine]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      issueId: issuesOptions[0]?.id ?? "",
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (camp) => {
    setEditing(camp);
    setForm({
      issueId: camp.issueId ?? camp.issue?.id ?? "",
      title: camp.title ?? "",
      description: camp.description ?? "",
      category: camp.category ?? "WILDLIFE",
      targetAmount: String(camp.targetAmount ?? ""),
      startAt: toDateInputValue(camp.startAt),
      endAt: toDateInputValue(camp.endAt),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setSuccess("");
    try {
      const body = {
        ...form,
        targetAmount:
          form.targetAmount === ""
            ? ""
            : Number.isNaN(Number(form.targetAmount))
            ? form.targetAmount
            : Number(form.targetAmount),
      };
      if (editing) {
        await api(`/campaigns/${editing.id}`, { method: "PUT", body });
        setSuccess(`Kampanye "${form.title}" berhasil diperbarui.`);
      } else {
        await api("/campaigns", { method: "POST", body });
        setSuccess(`Draft kampanye "${form.title}" berhasil dibuat.`);
      }
      setModalOpen(false);
      fetchMine();
    } catch (err) {
      setFormError(err);
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (camp, action) => {
    setActionBusyId(camp.id);
    setError(null);
    setSuccess("");
    try {
      if (action === "delete") {
        await api(`/campaigns/${camp.id}`, { method: "DELETE" });
        setSuccess(`Draft "${camp.title}" dihapus.`);
      } else {
        await api(`/campaigns/${camp.id}/${action}`, { method: "POST" });
        setSuccess(`Aksi "${action}" pada "${camp.title}" berhasil.`);
      }
      fetchMine();
    } catch (err) {
      setError(err);
    } finally {
      setActionBusyId(null);
    }
  };

  const columns = [
    {
      key: "title",
      label: "Kampanye",
      render: (r) => (
        <div className="max-w-xs">
          <Link to={`/campaigns/${r.id}`} className="font-bold text-ink hover:text-burgundy hover:underline">
            {r.title}
          </Link>
          <p className="mt-0.5 text-xs text-ink-muted">
            {CATEGORY_LABELS[r.category] ?? r.category} • Isu: {r.issue?.title ?? "—"}
          </p>
          {r.rejectionReason ? (
            <p className="mt-1 rounded bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-800">
              Alasan ditolak: {r.rejectionReason}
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
      key: "funding",
      label: "Progres Dana",
      render: (r) => (
        <div className="text-xs">
          <p className="font-bold text-burgundy">{formatRupiah(r.raisedAmount ?? 0)}</p>
          <p className="text-ink-muted">Target: {formatRupiah(r.targetAmount)}</p>
          <p className="text-[11px] text-ink-muted">s.d. {formatDate(r.endAt)}</p>
        </div>
      ),
    },
    {
      key: "actions",
      label: "Aksi State Machine",
      render: (r) => {
        const busy = actionBusyId === r.id;
        const canEdit = ["DRAFT", "REJECTED"].includes(r.status);
        const canSubmit = ["DRAFT", "REJECTED"].includes(r.status);
        const canWithdraw = r.status === "SUBMITTED";
        const canClose = r.status === "PUBLISHED";
        const canDelete = r.status === "DRAFT";

        return (
          <div className="flex flex-wrap gap-1.5">
            {canEdit ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => openEdit(r)}
                className="rounded-lg border border-paper-border bg-white px-2.5 py-1 text-xs font-bold text-ink hover:bg-paper-soft"
              >
                Ubah
              </button>
            ) : null}
            {canSubmit ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction(r, "submit")}
                className="rounded-lg bg-burgundy px-2.5 py-1 text-xs font-bold text-white hover:bg-burgundy-light disabled:opacity-50"
              >
                Ajukan
              </button>
            ) : null}
            {canWithdraw ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction(r, "withdraw")}
                className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900"
              >
                Tarik
              </button>
            ) : null}
            {canClose ? (
              <>
                <Link
                  to={`/organization/campaigns/${r.id}/reports`}
                  className="rounded-lg border border-burgundy/30 bg-paper-soft px-2.5 py-1 text-xs font-bold text-burgundy"
                >
                  Laporan
                </Link>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction(r, "close")}
                  className="rounded-lg border border-stone-300 bg-stone-100 px-2.5 py-1 text-xs font-bold text-stone-800"
                >
                  Tutup
                </button>
              </>
            ) : null}
            {r.status === "CLOSED" ? (
              <Link
                to={`/organization/campaigns/${r.id}/reports`}
                className="rounded-lg border border-burgundy/30 bg-paper-soft px-2.5 py-1 text-xs font-bold text-burgundy"
              >
                Tambah Laporan
              </Link>
            ) : null}
            {canDelete ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction(r, "delete")}
                className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700"
              >
                Hapus
              </button>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
            Portal Organisasi • State Machine R1
          </p>
          <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink">Kelola Kampanye</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Buat draft, perbaiki kampanye ditolak, ajukan untuk review admin, dan kelola penutupan kampanye.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="rounded-xl bg-burgundy px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-burgundy-light"
        >
          + Buat Draft Kampanye
        </button>
      </div>

      <SuccessBanner message={success} onClose={() => setSuccess("")} />

      <DataTable
        searchValue={q}
        onSearchChange={(v) => {
          setQ(v);
          setPage(1);
        }}
        searchPlaceholder="Cari judul kampanye Anda..."
        filters={
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter status kampanye"
            className="max-w-full rounded-xl border border-paper-border bg-white px-3 py-2.5 text-sm text-ink"
          >
            <option value="">Semua Status</option>
            {CAMPAIGN_STATUS_OPTIONS.map((opt) => (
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
          { value: "ending_soon", label: "Segera Berakhir" },
          { value: "target_desc", label: "Target Terbesar" },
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
        onRetry={fetchMine}
        emptyTitle="Belum ada kampanye"
        emptyDescription="Klik '+ Buat Draft Kampanye' untuk membuat pengajuan kampanye baru."
        meta={meta}
        onPageChange={setPage}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Ubah Kampanye" : "Buat Draft Kampanye"}
        subtitle="Validasi aturan bisnis dan input dilakukan oleh backend."
        maxWidth="max-w-2xl"
      >
        <ErrorBanner error={formError} className="mb-4" />
        <form noValidate onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Isu Terkait" htmlFor="camp-issue" error={formError?.errors?.issueId} requiredMark>
              <select
                id="camp-issue"
                value={form.issueId}
                onChange={(e) => setForm({ ...form, issueId: e.target.value })}
                className={inputClass(Boolean(formError?.errors?.issueId))}
              >
                <option value="">-- Pilih Isu --</option>
                {issuesOptions.map((iss) => (
                  <option key={iss.id} value={iss.id}>
                    {iss.title}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Kategori Bantuan" htmlFor="camp-cat" error={formError?.errors?.category} requiredMark>
              <select
                id="camp-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={inputClass(Boolean(formError?.errors?.category))}
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Judul Kampanye" htmlFor="camp-title" error={formError?.errors?.title} requiredMark>
            <input
              id="camp-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Minimal 5 karakter"
              className={inputClass(Boolean(formError?.errors?.title))}
            />
          </FormField>

          <FormField
            label="Deskripsi, Penerima Manfaat & Rincian Penggunaan Dana"
            htmlFor="camp-desc"
            error={formError?.errors?.description}
            hint="Minimal 30 karakter. Jelaskan tujuan, penanggung jawab, dan rincian penggunaan dana."
            requiredMark
          >
            <textarea
              id="camp-desc"
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClass(Boolean(formError?.errors?.description))}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Target Dana (Rp)" htmlFor="camp-target" error={formError?.errors?.targetAmount} requiredMark>
              <input
                id="camp-target"
                type="text"
                value={form.targetAmount}
                onChange={(e) => setForm({ ...form, targetAmount: e.target.value })}
                placeholder="50000000"
                className={inputClass(Boolean(formError?.errors?.targetAmount))}
              />
            </FormField>
            <FormField label="Tanggal Mulai" htmlFor="camp-start" error={formError?.errors?.startAt} requiredMark>
              <input
                id="camp-start"
                type="date"
                value={form.startAt}
                onChange={(e) => setForm({ ...form, startAt: e.target.value })}
                className={inputClass(Boolean(formError?.errors?.startAt))}
              />
            </FormField>
            <FormField label="Tanggal Berakhir" htmlFor="camp-end" error={formError?.errors?.endAt} requiredMark>
              <input
                id="camp-end"
                type="date"
                value={form.endAt}
                onChange={(e) => setForm({ ...form, endAt: e.target.value })}
                className={inputClass(Boolean(formError?.errors?.endAt))}
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-paper-border px-4 py-2 text-xs font-bold text-ink"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-burgundy px-5 py-2 text-xs font-bold text-white disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Simpan sebagai Draft"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
