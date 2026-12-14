// Helper Fetch API — sesi cookie dikirim otomatis (credentials),
// error API dilempar terstruktur: { status, message, errors }.

// Handler 401 global: didaftarkan oleh AuthContext agar sesi kedaluwarsa
// otomatis mengosongkan user + arahkan ke /login (bukan banner error per halaman).
const PUBLIC_PATHS = ["/auth/", "/me"];

function notifyMutation(type, message) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("ruangaksi:toast", { detail: { type, message } }));
  }
}
let unauthorizedHandler = null;
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = typeof fn === "function" ? fn : null;
}

// GET berjalan-lari (race): hanya request GET TERAKHIR per PATH PENUH
// (base + query) yang dipakai — request sebelumnya di-abort supaya respons
// basi tidak menimpa data baru. Kunci = path penuh, bukan base, supaya dua
// GET bersamaan ke endpoint yang sama dengan query BERBEDA tidak saling abort
// (mis. Dashboard memuat /campaigns?limit=100 dan /campaigns?status=CLOSED).
const inflightGets = new Map();

export async function api(path, { method = "GET", body, headers } = {}) {
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  let signal;
  let controller;
  if (method === "GET") {
    inflightGets.get(path)?.abort();
    controller = new AbortController();
    inflightGets.set(path, controller);
    signal = controller.signal;
  }

  try {
    const res = await fetch(`/api${path}`, {
      method,
      credentials: "include",
      headers: body && !isFormData ? { "Content-Type": "application/json", ...headers } : headers,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
      ...(signal ? { signal } : {}),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && !PUBLIC_PATHS.some((p) => path.startsWith(p))) {
        unauthorizedHandler?.();
      }
      const message = json.message ?? `Terjadi kesalahan (${res.status})`;
      if (method !== "GET") notifyMutation("error", message);
      const err = new Error(message);
      err.status = res.status;
      err.errors = json.errors ?? null;
      throw err;
    }
    if (method !== "GET") {
      const successMessages = [
        ["/auth/login", "Berhasil masuk ke akun."],
        ["/auth/logout", "Berhasil keluar dari akun."],
        ["/organizations/register", "Pendaftaran organisasi berhasil dikirim."],
        ["/donations", "Donasi berhasil dikirim."],
      ];
      const matchedMessage = successMessages.find(([prefix]) => path === prefix || (prefix === "/donations" && path.startsWith(prefix)));
      const fallback = matchedMessage?.[1] ?? (method === "POST" ? "Tindakan berhasil diproses." : "Perubahan berhasil disimpan.");
      notifyMutation("success", json.message ?? fallback);
    }
    return json;
  } catch (thrown) {
    // Di-abort oleh request GET yang lebih baru → respons ini basi: tandai agar
    // ErrorBanner mengabaikannya (bukan error yang perlu diperlihatkan).
    if (signal?.aborted) {
      const stale = new Error("Permintaan dibatalkan karena ada pencarian/filter baru");
      stale.stale = true;
      stale.status = 0;
      throw stale;
    }
    if (method !== "GET" && !thrown.status) {
      notifyMutation("error", "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    }
    throw thrown;
  } finally {
    if (controller && inflightGets.get(path) === controller) {
      inflightGets.delete(path);
    }
  }
}

// Hanya http(s) yang boleh jadi href eksternal — mencegah javascript:/data:
// dari data user/API dirender sebagai link (vektor XSS tersimpan).
export function safeExternalHref(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url.trim()) ? url.trim() : "#";
}

export function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      qs.set(key, String(val).trim());
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export function formatRupiah(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function toDateInputValue(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  // Pakai komponen tanggal LOKAL — toISOString() menggeser tanggal
  // satu hari ke belakang untuk waktu sebelum offset zona waktu pengguna.
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// Helper defensif: endpoint lama/stub pernah membalas object { message: "TODO..." }
// alih-alih array — list tetap aman dirender sebagai array kosong.
export function ensureArray(data) {
  return Array.isArray(data) ? data : [];
}

export const CATEGORY_OPTIONS = [
  { value: "WILDLIFE", label: "Satwa & Ekosistem" },
  { value: "COMMUNITY", label: "Masyarakat & Kemanusiaan" },
  { value: "FOREST", label: "Hutan & Lingkungan" },
  { value: "CIVIC", label: "Aksi Sipil & Publik" },
  { value: "OTHER", label: "Lainnya" },
];

export const CATEGORY_LABELS = Object.fromEntries(
  CATEGORY_OPTIONS.map((c) => [c.value, c.label])
);

export const CAMPAIGN_STATUS_OPTIONS = [
  { value: "DRAFT", label: "Draft" },
  { value: "SUBMITTED", label: "Diajukan" },
  { value: "UNDER_REVIEW", label: "Direview" },
  { value: "PUBLISHED", label: "Dipublikasikan" },
  { value: "REJECTED", label: "Ditolak" },
  { value: "WITHDRAWN", label: "Ditarik" },
  { value: "CLOSED", label: "Ditutup" },
];

// Label status dalam Bahasa Indonesia — dipakai StatusBadge & tampilan inline
// supaya enum teknis (SUBMITTED, PROOF_SUBMITTED, dst.) tidak pernah tampil ke
// pengguna akhir.
export const CAMPAIGN_LABELS = Object.fromEntries(
  CAMPAIGN_STATUS_OPTIONS.map((o) => [o.value, o.label])
);

export const DONATION_STATUS_OPTIONS = [
  { value: "PENDING", label: "Menunggu Bukti" },
  { value: "PROOF_SUBMITTED", label: "Bukti Terkirim" },
  { value: "VERIFIED", label: "Terverifikasi" },
  { value: "REJECTED", label: "Ditolak" },
  { value: "CANCELLED", label: "Dibatalkan" },
];

export const CONTENT_STATUS_OPTIONS = [
  { value: "DRAFT", label: "Draft" },
  { value: "PUBLISHED", label: "Dipublikasikan" },
  { value: "ARCHIVED", label: "Diarsipkan" },
];

export const ORG_STATUS_OPTIONS = [
  { value: "PENDING", label: "Menunggu Verifikasi" },
  { value: "VERIFIED", label: "Terverifikasi" },
  { value: "REJECTED", label: "Ditolak" },
];
