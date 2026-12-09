import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { optionalAuth } from "../middleware/optionalAuth.js";
import { ok, listMeta, parseListQuery } from "../lib/response.js";
import { httpError } from "../lib/httpError.js";
import { validate } from "../validators/schemas.js";
import {
  campaignCreateSchema,
  campaignUpdateSchema,
  campaignRejectSchema,
  campaignListQuerySchema,
} from "../validators/campaign.js";
import {
  EDITABLE_STATUSES,
  PUBLIC_STATUSES,
  isOwner,
  allowedActions,
  assertCanTransition,
  transitionCampaign,
  assertPeriod,
  assertNotExpired,
  assertIssuePublished,
  withFunding,
} from "../services/campaign.service.js";

// ==== /api/campaigns (Anggota B) — kontrak: spesifikasi §5.3 ====
//
// Urutan pemeriksaan di setiap aksi (agar kode status konsisten):
//   401 belum login → 403 peran/kepemilikan salah → 404 tidak ada →
//   409 status tidak mengizinkan aksi (R1) → 422 aturan bisnis/validasi.
// Perpindahan status selalu lewat transitionCampaign() (atomik + audit log).
//
// CATATAN: GET/POST /api/campaigns/:id/reports (laporan penyaluran) milik
// Anggota C — dipasang di file ini oleh C bila perlu, atau di router terpisah.

const router = Router();

const orgSummary = { select: { id: true, name: true, verificationStatus: true } };
const issueSummary = { select: { id: true, title: true, slug: true } };

async function loadCampaign(id) {
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: { organization: orgSummary, issue: issueSummary },
  });
  if (!campaign) throw httpError(404, "Kampanye tidak ditemukan");
  return campaign;
}

function assertOwner(req, campaign) {
  if (!isOwner(req.user, campaign)) {
    throw httpError(403, "Kampanye ini bukan milik organisasi Anda");
  }
}

function assertOrgVerified(organization) {
  if (organization.verificationStatus !== "VERIFIED") {
    throw httpError(403, `Organisasi berstatus ${organization.verificationStatus}; hanya organisasi VERIFIED yang dapat mengajukan kampanye`);
  }
}

// Respons aksi: kampanye lengkap + aksi yang masih tersedia bagi pemanggil.
async function respondCampaign(req, res, id, status = 200) {
  const campaign = await loadCampaign(id);
  const withFund = await withFunding(campaign);
  res.status(status).json(ok({ ...withFund, allowedActions: allowedActions(req.user, campaign) }));
}

const SORTS = {
  newest: [{ createdAt: "desc" }, { id: "asc" }],
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
  title_asc: [{ title: "asc" }, { id: "asc" }],
  title_desc: [{ title: "desc" }, { id: "asc" }],
  ending_soon: [{ endAt: "asc" }, { id: "asc" }],
  target_desc: [{ targetAmount: "desc" }, { id: "asc" }],
};

// GET /api/campaigns
//   publik       → PUBLISHED (boleh ?status=CLOSED untuk kampanye selesai)
//   ?mine=true   → ORGANIZATION: semua kampanye organisasinya (+ ?status=a,b)
//   ADMIN        → ?status=SUBMITTED,UNDER_REVIEW (default PUBLISHED)
//   filter: q, issueId, category ; sort ; page, limit
router.get("/", optionalAuth, async (req, res, next) => {
  try {
    const query = validate(campaignListQuerySchema, req.query);
    const { page, limit, skip } = parseListQuery(req.query);
    const admin = req.user?.role === "ADMIN";
    const mine = query.mine === "true";

    const where = {};
    let privileged = admin;
    if (mine) {
      if (!req.user) throw httpError(401, "Login diperlukan");
      if (req.user.role !== "ORGANIZATION" || !req.user.organization) {
        throw httpError(403, "Hanya akun organisasi yang memiliki daftar kampanye sendiri");
      }
      where.organizationId = req.user.organization.id;
      if (query.status) where.status = { in: query.status };
      privileged = true;
    } else if (admin) {
      where.status = { in: query.status ?? ["PUBLISHED"] };
    } else {
      const wanted = query.status ?? ["PUBLISHED"];
      if (!wanted.every((s) => PUBLIC_STATUSES.includes(s))) {
        throw httpError(403, "Status tersebut hanya dapat dilihat admin atau organisasi pemilik");
      }
      where.status = { in: wanted };
    }
    if (query.issueId) where.issueId = query.issueId;
    if (query.category) where.category = query.category;
    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: "insensitive" } },
        { description: { contains: query.q, mode: "insensitive" } },
      ];
    }

    const [total, campaigns] = await prisma.$transaction([
      prisma.campaign.count({ where }),
      prisma.campaign.findMany({
        where,
        skip,
        take: limit,
        orderBy: SORTS[query.sort ?? "newest"],
        include: { organization: orgSummary, issue: issueSummary },
      }),
    ]);
    const items = (await withFunding(campaigns)).map((c) => {
      if (!privileged) delete c.rejectionReason;
      return c;
    });
    res.json(ok(items, listMeta({ page, limit, total })));
  } catch (err) {
    next(err);
  }
});

// GET /api/campaigns/:id — detail + organisasi + progres dana VERIFIED + laporan penyaluran.
// PUBLISHED/CLOSED terlihat publik; status lain hanya admin & organisasi pemilik (selain itu 404).
router.get("/:id", optionalAuth, async (req, res, next) => {
  try {
    const campaign = await prisma.campaign.findUnique({
      where: { id: req.params.id },
      include: {
        organization: { select: { id: true, name: true, description: true, verificationStatus: true } },
        issue: { select: { id: true, title: true, slug: true, category: true } },
        reports: { orderBy: [{ reportDate: "desc" }, { id: "asc" }] },
      },
    });
    const admin = req.user?.role === "ADMIN";
    const owner = campaign ? isOwner(req.user, campaign) : false;
    if (!campaign || (!PUBLIC_STATUSES.includes(campaign.status) && !admin && !owner)) {
      throw httpError(404, "Kampanye tidak ditemukan");
    }
    const detail = await withFunding(campaign);
    if (!admin && !owner) delete detail.rejectionReason;
    res.json(ok({ ...detail, allowedActions: allowedActions(req.user, campaign) }));
  } catch (err) {
    next(err);
  }
});

// POST /api/campaigns — ORGANIZATION membuat DRAFT.
router.post("/", requireAuth, requireRole("ORGANIZATION"), async (req, res, next) => {
  try {
    const org = req.user.organization;
    if (!org) throw httpError(403, "Akun belum terdaftar sebagai organisasi");
    if (org.verificationStatus === "REJECTED") throw httpError(403, "Verifikasi organisasi ditolak; tidak dapat membuat kampanye");

    const data = validate(campaignCreateSchema, req.body);
    assertPeriod(data.startAt, data.endAt);
    await assertIssuePublished(data.issueId);

    const created = await prisma.campaign.create({
      data: { ...data, organizationId: org.id, status: "DRAFT" },
    });
    await respondCampaign(req, res, created.id, 201);
  } catch (err) {
    next(err);
  }
});

// PUT /api/campaigns/:id — pemilik mengubah; hanya saat DRAFT atau REJECTED.
router.put("/:id", requireAuth, requireRole("ORGANIZATION"), async (req, res, next) => {
  try {
    const campaign = await loadCampaign(req.params.id);
    assertOwner(req, campaign);
    const data = validate(campaignUpdateSchema, req.body);
    if (Object.keys(data).length === 0) {
      throw httpError(422, "Validasi gagal", { _: "Tidak ada field yang diubah" });
    }
    if (!EDITABLE_STATUSES.includes(campaign.status)) {
      throw httpError(409, `Kampanye berstatus ${campaign.status}; hanya DRAFT atau REJECTED yang dapat diubah`);
    }
    assertPeriod(data.startAt ?? campaign.startAt, data.endAt ?? campaign.endAt);
    if (data.issueId && data.issueId !== campaign.issueId) await assertIssuePublished(data.issueId);

    // guard atomik: status belum berubah sejak dibaca
    const { count } = await prisma.campaign.updateMany({
      where: { id: campaign.id, status: { in: EDITABLE_STATUSES } },
      data,
    });
    if (count === 0) throw httpError(409, "Status kampanye berubah saat proses; muat ulang data");
    await respondCampaign(req, res, campaign.id);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/campaigns/:id — pemilik menghapus; hanya DRAFT.
router.delete("/:id", requireAuth, requireRole("ORGANIZATION"), async (req, res, next) => {
  try {
    const campaign = await loadCampaign(req.params.id);
    assertOwner(req, campaign);
    if (campaign.status !== "DRAFT") {
      throw httpError(409, `Kampanye berstatus ${campaign.status}; hanya DRAFT yang dapat dihapus`);
    }
    const { count } = await prisma.campaign.deleteMany({ where: { id: campaign.id, status: "DRAFT" } });
    if (count === 0) throw httpError(409, "Status kampanye berubah saat proses; muat ulang data");
    res.json(ok({ id: campaign.id, deleted: true }));
  } catch (err) {
    next(err);
  }
});

// POST /api/campaigns/:id/submit — pemilik: DRAFT|REJECTED → SUBMITTED
router.post("/:id/submit", requireAuth, requireRole("ORGANIZATION"), async (req, res, next) => {
  try {
    const campaign = await loadCampaign(req.params.id);
    assertOwner(req, campaign);
    assertCanTransition(campaign, "submit");
    assertOrgVerified(campaign.organization);
    assertNotExpired(campaign.endAt);
    await assertIssuePublished(campaign.issueId);
    await transitionCampaign({
      id: campaign.id,
      name: "submit",
      actorId: req.user.id,
      detail: `Kampanye "${campaign.title}" diajukan oleh "${campaign.organization.name}"`,
      data: { rejectionReason: null },
    });
    await respondCampaign(req, res, campaign.id);
  } catch (err) {
    next(err);
  }
});

// POST /api/campaigns/:id/withdraw — pemilik: SUBMITTED → WITHDRAWN
router.post("/:id/withdraw", requireAuth, requireRole("ORGANIZATION"), async (req, res, next) => {
  try {
    const campaign = await loadCampaign(req.params.id);
    assertOwner(req, campaign);
    assertCanTransition(campaign, "withdraw");
    await transitionCampaign({
      id: campaign.id,
      name: "withdraw",
      actorId: req.user.id,
      detail: `Kampanye "${campaign.title}" ditarik oleh "${campaign.organization.name}"`,
    });
    await respondCampaign(req, res, campaign.id);
  } catch (err) {
    next(err);
  }
});

// POST /api/campaigns/:id/review — ADMIN: SUBMITTED → UNDER_REVIEW
router.post("/:id/review", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const campaign = await loadCampaign(req.params.id);
    assertCanTransition(campaign, "review");
    await transitionCampaign({
      id: campaign.id,
      name: "review",
      actorId: req.user.id,
      detail: `Review kampanye "${campaign.title}" dimulai`,
    });
    await respondCampaign(req, res, campaign.id);
  } catch (err) {
    next(err);
  }
});

// POST /api/campaigns/:id/approve — ADMIN: UNDER_REVIEW → PUBLISHED
router.post("/:id/approve", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const campaign = await loadCampaign(req.params.id);
    assertCanTransition(campaign, "approve");
    if (campaign.organization.verificationStatus !== "VERIFIED") {
      throw httpError(422, "Organisasi belum VERIFIED; kampanye tidak dapat dipublikasikan");
    }
    assertNotExpired(campaign.endAt);
    await transitionCampaign({
      id: campaign.id,
      name: "approve",
      actorId: req.user.id,
      detail: `Kampanye "${campaign.title}" disetujui dan dipublikasikan`,
    });
    await respondCampaign(req, res, campaign.id);
  } catch (err) {
    next(err);
  }
});

// POST /api/campaigns/:id/reject — ADMIN: UNDER_REVIEW → REJECTED (alasan wajib)
router.post("/:id/reject", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const { reason } = validate(campaignRejectSchema, req.body);
    const campaign = await loadCampaign(req.params.id);
    assertCanTransition(campaign, "reject");
    await transitionCampaign({
      id: campaign.id,
      name: "reject",
      actorId: req.user.id,
      detail: `Kampanye "${campaign.title}" ditolak: ${reason}`,
      data: { rejectionReason: reason },
    });
    await respondCampaign(req, res, campaign.id);
  } catch (err) {
    next(err);
  }
});

// POST /api/campaigns/:id/close — ADMIN atau pemilik: PUBLISHED → CLOSED
router.post("/:id/close", requireAuth, requireRole("ADMIN", "ORGANIZATION"), async (req, res, next) => {
  try {
    const campaign = await loadCampaign(req.params.id);
    if (req.user.role === "ORGANIZATION") assertOwner(req, campaign);
    assertCanTransition(campaign, "close");
    await transitionCampaign({
      id: campaign.id,
      name: "close",
      actorId: req.user.id,
      detail: `Kampanye "${campaign.title}" ditutup oleh ${req.user.role === "ADMIN" ? "admin" : `"${campaign.organization.name}"`}`,
    });
    await respondCampaign(req, res, campaign.id);
  } catch (err) {
    next(err);
  }
});

export default router;
