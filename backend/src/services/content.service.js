import { prisma } from "../lib/prisma.js";
import { httpError } from "../lib/httpError.js";

// ---------- slug ----------
export function slugify(text) {
  const s = String(text)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return s || "isu";
}

// explicit=true: slug dari pengguna → bentrok = 409. Otomatis: tambah -2, -3, ...
export async function uniqueSlug(base, { explicit = false, excludeId } = {}) {
  const taken = async (slug) => {
    const found = await prisma.issue.findUnique({ where: { slug }, select: { id: true } });
    return found && found.id !== excludeId;
  };
  if (explicit) {
    if (await taken(base)) throw httpError(409, "Slug sudah dipakai isu lain");
    return base;
  }
  let slug = base;
  for (let i = 2; i < 100 && (await taken(slug)); i++) slug = `${base}-${i}`;
  return slug;
}

// ---------- relasi M2M IssueNews ----------
export async function assertAllExist(delegate, ids, field, label) {
  if (!ids || ids.length === 0) return;
  const found = await delegate.count({ where: { id: { in: ids } } });
  if (found !== ids.length) {
    throw httpError(422, "Validasi gagal", { [field]: `${label} dengan id tidak dikenal ikut dipilih` });
  }
}

// Ganti seluruh set relasi sebuah isu (dipanggil di dalam prisma.$transaction).
export async function replaceIssueNews(tx, issueId, newsIds) {
  await assertAllExist(tx.news, newsIds, "newsIds", "Berita");
  await tx.issueNews.deleteMany({ where: { issueId } });
  if (newsIds.length) {
    await tx.issueNews.createMany({ data: newsIds.map((newsId) => ({ issueId, newsId })) });
  }
}

// Ganti seluruh set relasi sebuah berita.
export async function replaceNewsIssues(tx, newsId, issueIds) {
  await assertAllExist(tx.issue, issueIds, "issueIds", "Isu");
  await tx.issueNews.deleteMany({ where: { newsId } });
  if (issueIds.length) {
    await tx.issueNews.createMany({ data: issueIds.map((issueId) => ({ issueId, newsId })) });
  }
}

// ---------- status konten (Issue & News) ----------
// DRAFT → PUBLISHED | ARCHIVED ; PUBLISHED → ARCHIVED ; ARCHIVED → PUBLISHED
const CONTENT_TRANSITIONS = {
  DRAFT: ["PUBLISHED", "ARCHIVED"],
  PUBLISHED: ["ARCHIVED"],
  ARCHIVED: ["PUBLISHED"],
};

export async function changeContentStatus(delegate, id, target, label) {
  const current = await delegate.findUnique({ where: { id }, select: { status: true } });
  if (!current) throw httpError(404, `${label} tidak ditemukan`);
  const allowedFrom = Object.entries(CONTENT_TRANSITIONS)
    .filter(([, targets]) => targets.includes(target))
    .map(([from]) => from);
  if (!allowedFrom.includes(current.status)) {
    throw httpError(409, `${label} berstatus ${current.status}; tidak dapat diubah menjadi ${target}`);
  }
  // guard atomik: hanya sukses bila status belum berubah sejak dibaca
  const { count } = await delegate.updateMany({
    where: { id, status: { in: allowedFrom } },
    data: { status: target },
  });
  if (count === 0) throw httpError(409, `${label} sudah berubah status; muat ulang data`);
}

// ---------- urutan daftar ----------
// Selalu ada tie-breaker id agar pagination stabil.
export function contentOrderBy(sort, { dateField }) {
  switch (sort) {
    case "oldest": return [{ [dateField]: "asc" }, { id: "asc" }];
    case "title_asc": return [{ title: "asc" }, { id: "asc" }];
    case "title_desc": return [{ title: "desc" }, { id: "asc" }];
    default: return [{ [dateField]: "desc" }, { id: "asc" }];
  }
}

// "sampai=2026-12-01" (tanpa jam) → inklusif sampai akhir hari itu (UTC).
export function inclusiveEnd(date) {
  const isMidnight = date.getUTCHours() === 0 && date.getUTCMinutes() === 0 && date.getUTCSeconds() === 0 && date.getUTCMilliseconds() === 0;
  return isMidnight ? new Date(date.getTime() + 86_400_000 - 1) : date;
}
