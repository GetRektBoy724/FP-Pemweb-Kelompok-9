import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { ok, listMeta } from "../lib/response.js";

// GET /api/admin/audit — log aktivitas, ADMIN only.
// Filter: ?actor= &action= &entityType= &entityId= &q= &dari= &sampai=
// Pagination: &page= &limit= ; urut terbaru dulu.

const router = Router();

router.get("/", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page ?? "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit ?? "10", 10) || 10));
    const skip = (page - 1) * limit;

    const where = {
      ...(req.query.actor ? { actorId: req.query.actor } : {}),
      ...(req.query.action ? { action: req.query.action } : {}),
      ...(req.query.entityType ? { entityType: req.query.entityType } : {}),
      ...(req.query.entityId ? { entityId: req.query.entityId } : {}),
      ...(req.query.q ? { detail: { contains: req.query.q, mode: "insensitive" } } : {}),
      ...(req.query.dari || req.query.sampai
        ? {
            createdAt: {
              ...(req.query.dari ? { gte: new Date(req.query.dari) } : {}),
              ...(req.query.sampai ? { lte: new Date(req.query.sampai) } : {}),
            },
          }
        : {}),
    };

    const [total, logs] = await prisma.$transaction([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: { actor: { select: { id: true, name: true, email: true, role: true } } },
      }),
    ]);

    res.json(ok(logs, listMeta({ page, limit, total })));
  } catch (err) {
    next(err);
  }
});

export default router;
