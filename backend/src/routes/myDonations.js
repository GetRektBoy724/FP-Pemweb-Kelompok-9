import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { ok, listMeta, parseListQuery } from "../lib/response.js";
import { validate } from "../validators/schemas.js";

// GET /api/my-donations: riwayat donasi milik user yang login.
// ?status= &q= (judul kampanye / kode referensi) &sort=newest|oldest|amount_desc|amount_asc &page= &limit=

const listQuerySchema = z.object({
  status: z.enum(["PENDING", "PROOF_SUBMITTED", "VERIFIED", "REJECTED", "CANCELLED"]).optional(),
  q: z.string().optional(),
  sort: z.enum(["newest", "oldest", "amount_desc", "amount_asc"]).optional(),
});

// Tie-breaker id supaya pagination stabil saat nilai kunci sama (konvensi B).
const SORTS = {
  newest: [{ createdAt: "desc" }, { id: "asc" }],
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
  amount_desc: [{ amount: "desc" }, { id: "asc" }],
  amount_asc: [{ amount: "asc" }, { id: "asc" }],
};

const router = Router();

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const query = validate(listQuerySchema, req.query);
    const { page, limit, skip } = parseListQuery(req.query);

    const where = {
      donorId: req.user.id,
      ...(query.status ? { status: query.status } : {}),
      ...(query.q
        ? {
            OR: [
              { referenceCode: { contains: query.q, mode: "insensitive" } },
              { campaign: { title: { contains: query.q, mode: "insensitive" } } },
            ],
          }
        : {}),
    };

    const [total, donations] = await prisma.$transaction([
      prisma.donation.count({ where }),
      prisma.donation.findMany({
        where,
        skip,
        take: limit,
        orderBy: SORTS[query.sort ?? "newest"],
        include: {
          campaign: { select: { id: true, title: true, status: true } },
          allocations: true,
        },
      }),
    ]);

    res.json(ok(donations, listMeta({ page, limit, total })));
  } catch (err) {
    next(err);
  }
});

export default router;
