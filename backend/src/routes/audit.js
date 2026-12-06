import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { ok, listMeta, parseListQuery } from "../lib/response.js";
import { validate } from "../validators/schemas.js";

// GET /api/admin/audit — log aktivitas, ADMIN only.
// Filter: ?actor= &action= &entityType= &entityId= &q= &dari= &sampai=
// Pagination: &page= &limit= ; urut terbaru dulu.

const listQuerySchema = z.object({
  actor: z.string().optional(),
  action: z.string().optional(),
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  q: z.string().optional(),
  dari: z.coerce.date().optional(),
  sampai: z.coerce.date().optional(),
});

const router = Router();

router.get("/", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const query = validate(listQuerySchema, req.query);
    const { page, limit, skip } = parseListQuery(req.query);

    const where = {
      ...(query.actor ? { actorId: query.actor } : {}),
      ...(query.action ? { action: query.action } : {}),
      ...(query.entityType ? { entityType: query.entityType } : {}),
      ...(query.entityId ? { entityId: query.entityId } : {}),
      ...(query.q ? { detail: { contains: query.q, mode: "insensitive" } } : {}),
      ...(query.dari || query.sampai
        ? {
            createdAt: {
              ...(query.dari ? { gte: query.dari } : {}),
              ...(query.sampai ? { lte: query.sampai } : {}),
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
