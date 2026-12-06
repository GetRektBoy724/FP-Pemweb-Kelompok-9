import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { ok, listMeta, parseListQuery } from "../lib/response.js";
import { writeAudit, AUDIT_ACTIONS, AUDIT_ENTITY_TYPES } from "../lib/audit.js";
import { validate } from "../validators/schemas.js";

// GET /api/admin/organizations — ?status=PENDING|VERIFIED|REJECTED &q= &page= &limit=
// POST /api/admin/organizations/:id/verify — PENDING → VERIFIED + audit
// POST /api/admin/organizations/:id/reject — PENDING → REJECTED + alasan wajib + audit

const rejectSchema = z.object({
  reason: z.string().trim().min(5, "Alasan penolakan wajib diisi (minimal 5 karakter)"),
});

const listQuerySchema = z.object({
  status: z.enum(["PENDING", "VERIFIED", "REJECTED"]).optional(),
  q: z.string().optional(),
});

const router = Router();
router.use(requireAuth, requireRole("ADMIN"));

router.get("/", async (req, res, next) => {
  try {
    const query = validate(listQuerySchema, req.query);
    const { page, limit, skip } = parseListQuery(req.query);
    const where = {
      ...(query.status ? { verificationStatus: query.status } : {}),
      ...(query.q ? { name: { contains: query.q, mode: "insensitive" } } : {}),
    };
    const [total, orgs] = await prisma.$transaction([
      prisma.organization.count({ where }),
      prisma.organization.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          owner: { select: { id: true, name: true, email: true } },
          _count: { select: { campaigns: true } },
        },
      }),
    ]);
    res.json(ok(orgs, listMeta({ page, limit, total })));
  } catch (err) {
    next(err);
  }
});

// Transisi PENDING → target dengan status-guard atomik (ruling Lampiran B):
// updateMany bersyarat menjamin hanya SATU pemanggil konkuren yang berhasil;
// count === 0 berarti status sudah bukan PENDING (atau id tidak ada).
async function transitionOrg({ orgId, target, actorId, action, detail }) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.organization.updateMany({
      where: { id: orgId, verificationStatus: "PENDING" },
      data: { verificationStatus: target },
    });
    if (count === 0) {
      return { conflict: true };
    }
    const [org] = await tx.organization.findMany({ where: { id: orgId }, take: 1 });
    await writeAudit(tx, {
      actorId,
      action,
      entityType: AUDIT_ENTITY_TYPES.ORGANIZATION,
      entityId: orgId,
      detail,
    });
    return { conflict: false, org };
  });
}

router.post("/:id/verify", async (req, res, next) => {
  try {
    const exists = await prisma.organization.findUnique({
      where: { id: req.params.id },
      select: { id: true, name: true, verificationStatus: true },
    });
    if (!exists) {
      return res.status(404).json({ message: "Organisasi tidak ditemukan" });
    }

    const { conflict, org } = await transitionOrg({
      orgId: req.params.id,
      target: "VERIFIED",
      actorId: req.user.id,
      action: AUDIT_ACTIONS.ORG_VERIFY,
      detail: `Organisasi "${exists.name}" diverifikasi`,
    });
    if (conflict) {
      const current = await prisma.organization.findUnique({
        where: { id: req.params.id },
        select: { verificationStatus: true },
      });
      return res.status(409).json({
        message: `Organisasi berstatus ${current?.verificationStatus ?? "bukan PENDING"}, tidak dapat diverifikasi`,
      });
    }
    res.json(ok(org));
  } catch (err) {
    next(err);
  }
});

router.post("/:id/reject", async (req, res, next) => {
  try {
    const data = validate(rejectSchema, req.body);
    const exists = await prisma.organization.findUnique({
      where: { id: req.params.id },
      select: { id: true, name: true, verificationStatus: true },
    });
    if (!exists) {
      return res.status(404).json({ message: "Organisasi tidak ditemukan" });
    }

    const { conflict, org } = await transitionOrg({
      orgId: req.params.id,
      target: "REJECTED",
      actorId: req.user.id,
      action: AUDIT_ACTIONS.ORG_REJECT,
      detail: `Organisasi "${exists.name}" ditolak: ${data.reason}`,
    });
    if (conflict) {
      return res.status(409).json({
        message: `Organisasi berstatus ${exists.verificationStatus}, tidak dapat ditolak`,
      });
    }
    res.json(ok(org));
  } catch (err) {
    next(err);
  }
});

export default router;
