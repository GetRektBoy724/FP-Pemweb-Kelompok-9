import { useEffect, useState, useCallback } from "react";
import DataTable from "../components/DataTable";
import StatusBadge from "../components/StatusBadge";
import Modal from "../components/Modal";
import FormField, { inputClass } from "../components/FormField";
import { ErrorBanner, SuccessBanner } from "../components/StateViews";
import {
  api,
  buildQuery,
  CONTENT_STATUS_OPTIONS,
  ensureArray,
  formatDate,
  toDateInputValue,
} from "../lib/api";

export default function AdminContent() {
  const [tab, setTab] = useState("issues"); // issues | news
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [allIssues, setAllIssues] = useState([]);
  const [allNews, setAllNews] = useState([]);

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const [issueForm, setIssueForm] = useState({
    title: "",
    slug: "",
    category: "",
    location: "",
    summary: "",
    newsIds: [],
  });

  const [newsForm, setNewsForm] = useState({
    title: "",
    summary: "",
    sourceName: "",
    sourceUrl: "",
    publishedAt: toDateInputValue(new Date()),
    issueIds: [],
  });

  const loadRelationOptions = useCallback(async () => {
    try {
      const [issRes, newsRes] = await Promise.allSettled([
        api("/issues?limit=100"),
        api("/news?limit=100"),
      ]);
      if (issRes.status === "fulfilled") setAllIssues(ensureArray(issRes.value.data));
      if (newsRes.status === "fulfilled") setAllNews(ensureArray(newsRes.value.data));
    } catch {
      // ignore helper errors
    }
  }, []);

  useEffect(() => {
    loadRelationOptions();
  }, [loadRelationOptions]);

  const fetchContent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const endpoint = tab === "issues" ? "/issues" : "/news";
      const qs = buildQuery({ q, status, page, limit: 10 });
      const res = await api(`${endpoint}${qs}`);
      setRows(ensureArray(res.data));
      setMeta(res.meta ?? null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [tab, q, status, page]);

  useEffect(() => {
    fetchContent();
  }, [fetchContent]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    if (tab === "issues") {
      setIssueForm({ title: "", slug: "", category: "", location: "", summary: "", newsIds: [] });
    } else {
      setNewsForm({
        title: "",
        summary: "",
        sourceName: "",
        sourceUrl: "",
        publishedAt: toDateInputValue(new Date()),
        issueIds: [],
      });
    }
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setFormError(null);
    if (tab === "issues") {
      setIssueForm({
        title: item.title ?? "",
        slug: item.slug ?? "",
        category: item.category ?? "",
        location: item.location ?? "",
        summary: item.summary ?? "",
        newsIds: ensureArray(item.news).map((n) => n.id),
      });
    } else {
      setNewsForm({
        title: item.title ?? "",
        summary: item.summary ?? "",
        sourceName: item.sourceName ?? "",
        sourceUrl: item.sourceUrl ?? "",
        publishedAt: toDateInputValue(item.publishedAt),
        issueIds: ensureArray(item.issues).map((i) => i.id),
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setSuccess("");
    try {
      if (tab === "issues") {
        const body = {
          title: issueForm.title,
          ...(issueForm.slug.trim() ? { slug: issueForm.slug.trim() } : {}),
          category: issueForm.category,
          location: issueForm.location || null,
          summary: issueForm.summary,
          newsIds: issueForm.newsIds,
        };
        if (editing) {
          await api(`/issues/${editing.id}`, { method: "PUT", body });
          setSuccess(`Isu "${issueForm.title}" diperbarui.`);
        } else {
          await api("/issues", { method: "POST", body });
          setSuccess(`Isu "${issueForm.title}" dibuat sebagai DRAFT.`);
        }
      } else {
        const body = { ...newsForm };
        if (editing) {
          await api(`/news/${editing.id}`, { method: "PUT", body });
          setSuccess(`Berita "${newsForm.title}" diperbarui.`);
        } else {
          await api("/news", { method: "POST", body });
          setSuccess(`Berita "${newsForm.title}" dibuat sebagai DRAFT.`);
        }
      }
      setModalOpen(false);
      fetchContent();
      loadRelationOptions();
    } catch (err) {
      setFormError(err);
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (item, nextStatus) => {
    setBusyId(item.id);
    setError(null);
    setSuccess("");
    try {
      const endpoint = tab === "issues" ? `/issues/${item.id}/status` : `/news/${item.id}/status`;
      await api(endpoint, { method: "PATCH", body: { status: nextStatus } });
      setSuccess(`Status "${item.title}" diubah menjadi ${nextStatus}.`);
      fetchContent();
    } catch (err) {
      setError(err);
    } finally {
      setBusyId(null);
    }
  };

  const toggleId = (arr, id) =>
    arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];

  const issueColumns = [
    {
      key: "title",
      label: "Isu",
      render: (r) => (
        <div>
          <p className="font-bold text-ink">{r.title}</p>
          <p className="text-xs text-ink-muted">
            {r.category} • {r.location ?? "Indonesia"} • slug: <code>{r.slug}</code>
          </p>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "counts",
      label: "Relasi",
      render: (r) => (
        <span className="text-xs text-ink-muted">
          {r.newsCount ?? 0} berita • {r.campaignCount ?? 0} kampanye
        </span>
      ),
    },
    {
      key: "actions",
      label: "Aksi",
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="rounded-lg border border-paper-border px-2.5 py-1 text-xs font-bold text-ink"
          >
            Ubah
          </button>
          {r.status !== "PUBLISHED" ? (
            <button
              type="button"
              disabled={busyId === r.id}
              onClick={() => changeStatus(r, "PUBLISHED")}
              className="rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white"
            >
              Publikasikan
            </button>
          ) : null}
          {r.status !== "ARCHIVED" ? (
            <button
              type="button"
              disabled={busyId === r.id}
              onClick={() => changeStatus(r, "ARCHIVED")}
              className="rounded-lg border border-stone-300 bg-stone-100 px-2.5 py-1 text-xs font-bold text-stone-700"
            >
              Arsipkan
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  const newsColumns = [
    {
      key: "title",
      label: "Berita Terkurasi",
      render: (r) => (
        <div className="max-w-sm">
          <p className="font-bold text-ink">{r.title}</p>
          <p className="text-xs text-ink-muted">
            {r.sourceName} • {formatDate(r.publishedAt)}
          </p>
          <div className="mt-1 flex flex-wrap gap-1">
            {ensureArray(r.issues).map((iss) => (
              <span
                key={iss.id}
                className="rounded bg-paper-soft px-1.5 py-0.5 text-[10px] font-bold text-burgundy"
              >
                {iss.title}
              </span>
            ))}
          </div>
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
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="rounded-lg border border-paper-border px-2.5 py-1 text-xs font-bold text-ink"
          >
            Ubah
          </button>
          {r.status !== "PUBLISHED" ? (
            <button
              type="button"
              disabled={busyId === r.id}
              onClick={() => changeStatus(r, "PUBLISHED")}
              className="rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white"
            >
              Publikasikan
            </button>
          ) : null}
          {r.status !== "ARCHIVED" ? (
            <button
              type="button"
              disabled={busyId === r.id}
              onClick={() => changeStatus(r, "ARCHIVED")}
              className="rounded-lg border border-stone-300 bg-stone-100 px-2.5 py-1 text-xs font-bold text-stone-700"
            >
              Arsipkan
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-burgundy">
            Panel Admin • Domain Anggota B (M2M IssueNews)
          </p>
          <h1 className="mt-1 font-serif text-3xl font-extrabold text-ink">
            Kelola Konten Isu & Berita
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Buat isu & berita kurasi (summary maks 500 karakter + tautan sumber), tautkan relasi many-to-many, dan publikasikan.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="rounded-xl bg-burgundy px-4 py-2.5 text-xs font-bold text-white hover:bg-burgundy-light"
        >
          + Tambah {tab === "issues" ? "Isu Baru" : "Berita Baru"}
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl border border-paper-border bg-white p-1">
        {[
          { key: "issues", label: "Daftar Isu" },
          { key: "news", label: "Berita Terkurasi" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setTab(t.key);
              setPage(1);
              setQ("");
              setStatus("");
            }}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              tab === t.key ? "bg-burgundy text-white" : "text-ink-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <SuccessBanner message={success} onClose={() => setSuccess("")} />

      <DataTable
        searchValue={q}
        onSearchChange={(v) => {
          setQ(v);
          setPage(1);
        }}
        searchPlaceholder={tab === "issues" ? "Cari judul isu..." : "Cari judul berita..."}
        filters={
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="max-w-full rounded-xl border border-paper-border bg-white px-3 py-2.5 text-sm text-ink"
          >
            <option value="">Semua Status</option>
            {CONTENT_STATUS_OPTIONS.map((opt) => (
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
        columns={tab === "issues" ? issueColumns : newsColumns}
        rows={rows}
        loading={loading}
        error={error}
        onRetry={fetchContent}
        meta={meta}
        onPageChange={setPage}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          tab === "issues"
            ? editing
              ? "Ubah Isu"
              : "Tambah Isu Baru"
            : editing
            ? "Ubah Berita Terkurasi"
            : "Tambah Berita Terkurasi"
        }
        maxWidth="max-w-2xl"
      >
        <ErrorBanner error={formError} className="mb-4" />

        {tab === "issues" ? (
          <form noValidate onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Judul Isu" htmlFor="iss-title" error={formError?.errors?.title} requiredMark>
                <input
                  id="iss-title"
                  type="text"
                  value={issueForm.title}
                  onChange={(e) => setIssueForm({ ...issueForm, title: e.target.value })}
                  className={inputClass(Boolean(formError?.errors?.title))}
                />
              </FormField>
              <FormField label="Slug (Opsional)" htmlFor="iss-slug" error={formError?.errors?.slug}>
                <input
                  id="iss-slug"
                  type="text"
                  value={issueForm.slug}
                  onChange={(e) => setIssueForm({ ...issueForm, slug: e.target.value })}
                  placeholder="otomatis jika kosong"
                  className={inputClass(Boolean(formError?.errors?.slug))}
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Kategori" htmlFor="iss-cat" error={formError?.errors?.category} requiredMark>
                <input
                  id="iss-cat"
                  type="text"
                  value={issueForm.category}
                  onChange={(e) => setIssueForm({ ...issueForm, category: e.target.value })}
                  placeholder="Lingkungan / Bencana / Pendidikan"
                  className={inputClass(Boolean(formError?.errors?.category))}
                />
              </FormField>
              <FormField label="Lokasi" htmlFor="iss-loc" error={formError?.errors?.location}>
                <input
                  id="iss-loc"
                  type="text"
                  value={issueForm.location}
                  onChange={(e) => setIssueForm({ ...issueForm, location: e.target.value })}
                  placeholder="Kalimantan & Sumatera"
                  className={inputClass(Boolean(formError?.errors?.location))}
                />
              </FormField>
            </div>

            <FormField label="Ringkasan Isu" htmlFor="iss-sum" error={formError?.errors?.summary} requiredMark>
              <textarea
                id="iss-sum"
                rows={3}
                value={issueForm.summary}
                onChange={(e) => setIssueForm({ ...issueForm, summary: e.target.value })}
                className={inputClass(Boolean(formError?.errors?.summary))}
              />
            </FormField>

            {allNews.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Tautkan Berita Terkait (M2M IssueNews)
                </p>
                <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-paper-border bg-paper-soft/40 p-3 text-xs">
                  {allNews.map((n) => (
                    <label key={n.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={issueForm.newsIds.includes(n.id)}
                        onChange={() =>
                          setIssueForm({ ...issueForm, newsIds: toggleId(issueForm.newsIds, n.id) })
                        }
                        className="accent-burgundy"
                      />
                      <span>{n.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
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
                {saving ? "Menyimpan..." : "Simpan Isu"}
              </button>
            </div>
          </form>
        ) : (
          <form noValidate onSubmit={handleSave} className="space-y-4">
            <FormField label="Judul Berita" htmlFor="news-title" error={formError?.errors?.title} requiredMark>
              <input
                id="news-title"
                type="text"
                value={newsForm.title}
                onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
                className={inputClass(Boolean(formError?.errors?.title))}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label="Nama Media" htmlFor="news-src" error={formError?.errors?.sourceName} requiredMark>
                <input
                  id="news-src"
                  type="text"
                  value={newsForm.sourceName}
                  onChange={(e) => setNewsForm({ ...newsForm, sourceName: e.target.value })}
                  className={inputClass(Boolean(formError?.errors?.sourceName))}
                />
              </FormField>
              <FormField label="URL Sumber Asli" htmlFor="news-url" error={formError?.errors?.sourceUrl} requiredMark>
                <input
                  id="news-url"
                  type="text"
                  value={newsForm.sourceUrl}
                  onChange={(e) => setNewsForm({ ...newsForm, sourceUrl: e.target.value })}
                  placeholder="https://..."
                  className={inputClass(Boolean(formError?.errors?.sourceUrl))}
                />
              </FormField>
              <FormField label="Tanggal Terbit" htmlFor="news-date" error={formError?.errors?.publishedAt} requiredMark>
                <input
                  id="news-date"
                  type="date"
                  value={newsForm.publishedAt}
                  onChange={(e) => setNewsForm({ ...newsForm, publishedAt: e.target.value })}
                  className={inputClass(Boolean(formError?.errors?.publishedAt))}
                />
              </FormField>
            </div>

            <FormField
              label={`Ringkasan Kurasi (${newsForm.summary.length}/500 karakter)`}
              htmlFor="news-sum"
              error={formError?.errors?.summary}
              hint="Maksimal 500 karakter; jangan menyalin isi artikel penuh."
              requiredMark
            >
              <textarea
                id="news-sum"
                rows={3}
                value={newsForm.summary}
                onChange={(e) => setNewsForm({ ...newsForm, summary: e.target.value })}
                className={inputClass(Boolean(formError?.errors?.summary))}
              />
            </FormField>

            {allIssues.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Tautkan ke Isu Sosial (M2M IssueNews)
                </p>
                <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-paper-border bg-paper-soft/40 p-3 text-xs">
                  {allIssues.map((iss) => (
                    <label key={iss.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newsForm.issueIds.includes(iss.id)}
                        onChange={() =>
                          setNewsForm({ ...newsForm, issueIds: toggleId(newsForm.issueIds, iss.id) })
                        }
                        className="accent-burgundy"
                      />
                      <span>{iss.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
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
                {saving ? "Menyimpan..." : "Simpan Berita"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
