import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { optionalAuth } from "../middleware/optionalAuth.js";
import { ok, listMeta, parseListQuery } from "../lib/response.js";
import { httpError } from "../lib/httpError.js";
import { validate } from "../validators/schemas.js";
import {
  issueCreateSchema,
  issueUpdateSchema,
  issueListQuerySchema,
  newsCreateSchema,
  newsUpdateSchema,
  newsListQuerySchema,
  contentStatusSchema,
} from "../validators/content.js";
import {
  slugify,
  uniqueSlug,
  replaceIssueNews,
  replaceNewsIssues,
  changeContentStatus,
  contentOrderBy,
  inclusiveEnd,
} from "../services/content.service.js";
import { withFunding } from "../services/campaign.service.js";
import { getTrendingIssues } from "../services/trending.service.js";

// ==== /api/issues  dan  /api/news (Anggota B) — kontrak: spesifikasi §5.2 ====
//
// Publik hanya melihat konten berstatus PUBLISHED. ADMIN (sesi login) melihat
// semua status dan boleh memfilter ?status= — dipakai halaman Kelola Konten.
// Berita = metadata kurasi + tautan sumber asli (jangan salin isi artikel).

const isAdmin = (req) => req.user?.role === "ADMIN";
const contains = (value) => ({ contains: value, mode: "insensitive" });

// ---------------------------------------------------------------- ISSUES
export const issueRouter = Router();

function flattenIssue(issue) {
  const { _count, news, ...rest } = issue;
  return {
    ...rest,
    ...(news ? { news: news.map((x) => x.news) } : {}),
    ...(_count ? { newsCount: _count.news, campaignCount: _count.campaigns } : {}),
  };
}

async function loadIssueForAdmin(id) {
  const issue = await prisma.issue.findUnique({
    where: { id },
    include: { news: { include: { news: true } } },
  });
  return issue ? flattenIssue(issue) : null;
}

// GET /api/issues — ?q &category &location &status(admin) &sort &page &limit
issueRouter.get("/", optionalAuth, async (req, res, next) => {
  try {
    const query = validate(issueListQuerySchema, req.query);
    const { page, limit, skip } = parseListQuery(req.query);
    const where = {
      status: isAdmin(req) ? query.status : "PUBLISHED",
      ...(query.q ? { OR: [{ title: contains(query.q) }, { summary: contains(query.q) }] } : {}),
      ...(query.category ? { category: { equals: query.category, mode: "insensitive" } } : {}),
      ...(query.location ? { location: contains(query.location) } : {}),
    };
    const [total, issues] = await prisma.$transaction([
      prisma.issue.count({ where }),
      prisma.issue.findMany({
        where,
        skip,
        take: limit,
        orderBy: contentOrderBy(query.sort, { dateField: "createdAt" }),
        include: {
          _count: {
            select: {
              news: { where: { news: { status: "PUBLISHED" } } },
              campaigns: { where: { status: "PUBLISHED" } },
            },
          },
        },
      }),
    ]);
    res.json(ok(issues.map(flattenIssue), listMeta({ page, limit, total })));
  } catch (err) {
    next(err);
  }
});

// GET /api/issues/:id — detail + berita terkait + kampanye PUBLISHED terkait (id atau slug)
issueRouter.get("/:id", optionalAuth, async (req, res, next) => {
  try {
    const admin = isAdmin(req);
    const key = req.params.id;
    const issue = await prisma.issue.findFirst({
      where: { OR: [{ id: key }, { slug: key }], ...(admin ? {} : { status: "PUBLISHED" }) },
      include: {
        news: {
          where: admin ? {} : { news: { status: "PUBLISHED" } },
          include: { news: true },
          orderBy: { news: { publishedAt: "desc" } },
        },
        campaigns: {
          where: { status: "PUBLISHED" },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          include: { organization: { select: { id: true, name: true, verificationStatus: true } } },
        },
      },
    });
    if (!issue) throw httpError(404, "Isu tidak ditemukan");
    const { campaigns, ...rest } = flattenIssue(issue);
    res.json(ok({ ...rest, campaigns: await withFunding(campaigns) }));
  } catch (err) {
    next(err);
  }
});

// POST /api/issues — ADMIN. Dibuat sebagai DRAFT; newsIds (opsional) menautkan berita.
issueRouter.post("/", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const { newsIds, slug, ...fields } = validate(issueCreateSchema, req.body);
    if ("location" in fields) fields.location = fields.location || null;
    const finalSlug = await uniqueSlug(slug ?? slugify(fields.title), { explicit: Boolean(slug) });

    const created = await prisma.$transaction(async (tx) => {
      const issue = await tx.issue.create({ data: { ...fields, slug: finalSlug, status: "DRAFT" } });
      if (newsIds) await replaceIssueNews(tx, issue.id, newsIds);
      return issue;
    });
    res.status(201).json(ok(await loadIssueForAdmin(created.id)));
  } catch (err) {
    next(err);
  }
});

// PUT /api/issues/:id — ADMIN. Field opsional; newsIds (bila dikirim) MENGGANTI seluruh relasi.
issueRouter.put("/:id", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const { newsIds, slug, ...fields } = validate(issueUpdateSchema, req.body);
    if (Object.keys(fields).length === 0 && slug === undefined && newsIds === undefined) {
      throw httpError(422, "Validasi gagal", { _: "Tidak ada field yang diubah" });
    }
    const existing = await prisma.issue.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!existing) throw httpError(404, "Isu tidak ditemukan");
    if ("location" in fields) fields.location = fields.location || null;
    const data = { ...fields };
    if (slug !== undefined) data.slug = await uniqueSlug(slug, { explicit: true, excludeId: existing.id });

    await prisma.$transaction(async (tx) => {
      if (Object.keys(data).length) await tx.issue.update({ where: { id: existing.id }, data });
      if (newsIds !== undefined) await replaceIssueNews(tx, existing.id, newsIds);
    });
    res.json(ok(await loadIssueForAdmin(existing.id)));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/issues/:id/status — ADMIN. {status: PUBLISHED|ARCHIVED}
issueRouter.patch("/:id/status", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const { status } = validate(contentStatusSchema, req.body);
    await changeContentStatus(prisma.issue, req.params.id, status, "Isu");
    res.json(ok(await loadIssueForAdmin(req.params.id)));
  } catch (err) {
    next(err);
  }
});

// ------------------------------------------------------------------ NEWS
export const newsRouter = Router();

function flattenNews(news) {
  const { issues, ...rest } = news;
  return { ...rest, issues: issues.map((x) => x.issue) };
}

const newsInclude = (admin) => ({
  issues: {
    where: admin ? {} : { issue: { status: "PUBLISHED" } },
    include: { issue: { select: { id: true, title: true, slug: true } } },
  },
});

async function loadNewsForAdmin(id) {
  const news = await prisma.news.findUnique({ where: { id }, include: newsInclude(true) });
  return news ? flattenNews(news) : null;
}

// GET /api/news — ?q &issueId &source &dari &sampai &status(admin) &sort &page &limit
newsRouter.get("/", optionalAuth, async (req, res, next) => {
  try {
    const admin = isAdmin(req);
    const query = validate(newsListQuerySchema, req.query);
    const { page, limit, skip } = parseListQuery(req.query);
    const where = {
      status: admin ? query.status : "PUBLISHED",
      ...(query.q ? { OR: [{ title: contains(query.q) }, { summary: contains(query.q) }] } : {}),
      ...(query.issueId ? { issues: { some: { issueId: query.issueId } } } : {}),
      ...(query.source ? { sourceName: contains(query.source) } : {}),
      ...(query.dari || query.sampai
        ? {
            publishedAt: {
              ...(query.dari ? { gte: query.dari } : {}),
              ...(query.sampai ? { lte: inclusiveEnd(query.sampai) } : {}),
            },
          }
        : {}),
    };
    const [total, items] = await prisma.$transaction([
      prisma.news.count({ where }),
      prisma.news.findMany({
        where,
        skip,
        take: limit,
        orderBy: contentOrderBy(query.sort, { dateField: "publishedAt" }),
        include: newsInclude(admin),
      }),
    ]);
    res.json(ok(items.map(flattenNews), listMeta({ page, limit, total })));
  } catch (err) {
    next(err);
  }
});

// GET /api/news/:id — detail + tautan sumber asli
newsRouter.get("/:id", optionalAuth, async (req, res, next) => {
  try {
    const admin = isAdmin(req);
    const news = await prisma.news.findFirst({
      where: { id: req.params.id, ...(admin ? {} : { status: "PUBLISHED" }) },
      include: newsInclude(admin),
    });
    if (!news) throw httpError(404, "Berita tidak ditemukan");
    res.json(ok(flattenNews(news)));
  } catch (err) {
    next(err);
  }
});

// POST /api/news — ADMIN. Dibuat sebagai DRAFT; issueIds (opsional) menautkan isu.
newsRouter.post("/", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const { issueIds, ...fields } = validate(newsCreateSchema, req.body);
    const created = await prisma.$transaction(async (tx) => {
      const news = await tx.news.create({ data: { ...fields, status: "DRAFT" } });
      if (issueIds) await replaceNewsIssues(tx, news.id, issueIds);
      return news;
    });
    res.status(201).json(ok(await loadNewsForAdmin(created.id)));
  } catch (err) {
    next(err);
  }
});

// PUT /api/news/:id — ADMIN. issueIds (bila dikirim) MENGGANTI seluruh relasi.
newsRouter.put("/:id", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const { issueIds, ...fields } = validate(newsUpdateSchema, req.body);
    if (Object.keys(fields).length === 0 && issueIds === undefined) {
      throw httpError(422, "Validasi gagal", { _: "Tidak ada field yang diubah" });
    }
    const existing = await prisma.news.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!existing) throw httpError(404, "Berita tidak ditemukan");

    await prisma.$transaction(async (tx) => {
      if (Object.keys(fields).length) await tx.news.update({ where: { id: existing.id }, data: fields });
      if (issueIds !== undefined) await replaceNewsIssues(tx, existing.id, issueIds);
    });
    res.json(ok(await loadNewsForAdmin(existing.id)));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/news/:id/status — ADMIN. {status: PUBLISHED|ARCHIVED}
newsRouter.patch("/:id/status", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const { status } = validate(contentStatusSchema, req.body);
    await changeContentStatus(prisma.news, req.params.id, status, "Berita");
    res.json(ok(await loadNewsForAdmin(req.params.id)));
  } catch (err) {
    next(err);
  }
});

// -------------------------------------------------------------- TRENDING
// Handler untuk GET /api/dashboard/trending. Route-nya dipasang oleh pemilik
// dashboard (Anggota C) di routes/dashboard.js:
//   import { trendingHandler } from "./content.js";
//   router.get("/trending", trendingHandler);
export async function trendingHandler(req, res, next) {
  try {
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit ?? "5", 10) || 5));
    const { items, meta } = await getTrendingIssues({ limit });
    res.json(ok(items, meta));
  } catch (err) {
    next(err);
  }
}
