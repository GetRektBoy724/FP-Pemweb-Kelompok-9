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

const router = Router();
router.use(requireAuth, requireRole("ADMIN"));

router.get("/", async (req, res, next) => {
  try {
    const { page, limit, skip } = parseListQuery(req.query);
    const where = {
      ...(req.query.status ? { verificationStatus: req.query.status } : {}),
      ...(req.query.q ? { name: { contains: req.query.q, mode: "insensitive" } } : {}),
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

router.post("/:id/verify", async (req, res, next) => {
  try {
    const org = await prisma.organization.findUnique({ where: { id: req.params.id } });
    if (!org) {
      return res.status(404).json({ message: "Organisasi tidak ditemukan" });
    }
    if (org.verificationStatus !== "PENDING") {
      return res.status(409).json({
        message: `Organisasi berstatus ${org.verificationStatus}, tidak dapat diverifikasi`,
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const o = await tx.organization.update({
        where: { id: org.id },
        data: { verificationStatus: "VERIFIED" },
      });
      await writeAudit(tx, {
        actorId: req.user.id,
        action: AUDIT_ACTIONS.ORG_VERIFY,
        entityType: AUDIT_ENTITY_TYPES.ORGANIZATION,
        entityId: org.id,
        detail: `Organisasi "${org.name}" diverifikasi`,
      });
      return o;
    });
    res.json(ok(updated));
  } catch (err) {
    next(err);
  }
});

router.post("/:id/reject", async (req, res, next) => {
  try {
    const data = validate(rejectSchema, req.body);
    const org = await prisma.organization.findUnique({ where: { id: req.params.id } });
    if (!org) {
      return res.status(404).json({ message: "Organisasi tidak ditemukan" });
    }
    if (org.verificationStatus !== "PENDING") {
      return res.status(409).json({
        message: `Organisasi berstatus ${org.verificationStatus}, tidak dapat ditolak`,
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const o = await tx.organization.update({
        where: { id: org.id },
        data: { verificationStatus: "REJECTED" },
      });
      await writeAudit(tx, {
        actorId: req.user.id,
        action: AUDIT_ACTIONS.ORG_REJECT,
        entityType: AUDIT_ENTITY_TYPES.ORGANIZATION,
        entityId: org.id,
        detail: `Organisasi "${org.name}" ditolak: ${data.reason}`,
      });
      return o;
    });
    res.json(ok(updated));
  } catch (err) {
    next(err);
  }
});

export default router;
