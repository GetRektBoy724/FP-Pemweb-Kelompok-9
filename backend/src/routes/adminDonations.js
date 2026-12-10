import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { ok, listMeta, parseListQuery } from "../lib/response.js";
import { validate } from "../validators/schemas.js";

// GET /api/admin/donations: antrean verifikasi bukti donasi, ADMIN only.
// ?status= (default PROOF_SUBMITTED, ALL = semua) &campaignId=
// &q= (kode referensi / nama / email donatur / judul kampanye)
// &sort=oldest|newest|amount_desc|amount_asc (default oldest: antrean FIFO) &page= &limit=
// Aksi verify/reject ada di routes/donations.js (/api/donations/:id/verify|reject).

const listQuerySchema = z.object({
  status: z.enum(["PENDING", "PROOF_SUBMITTED", "VERIFIED", "REJECTED", "CANCELLED", "ALL"]).optional(),
  campaignId: z.string().optional(),
  q: z.string().optional(),
  sort: z.enum(["oldest", "newest", "amount_desc", "amount_asc"]).optional(),
});

// Tie-breaker id supaya pagination stabil saat nilai kunci sama (konvensi B).
const SORTS = {
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
  newest: [{ createdAt: "desc" }, { id: "asc" }],
  amount_desc: [{ amount: "desc" }, { id: "asc" }],
  amount_asc: [{ amount: "asc" }, { id: "asc" }],
};

const router = Router();
router.use(requireAuth, requireRole("ADMIN"));

router.get("/", async (req, res, next) => {
  try {
    const query = validate(listQuerySchema, req.query);
    const { page, limit, skip } = parseListQuery(req.query);
    const status = query.status ?? "PROOF_SUBMITTED";

    const where = {
      ...(status !== "ALL" ? { status } : {}),
      ...(query.campaignId ? { campaignId: query.campaignId } : {}),
      ...(query.q
        ? {
            OR: [
              { referenceCode: { contains: query.q, mode: "insensitive" } },
              { donor: { name: { contains: query.q, mode: "insensitive" } } },
              { donor: { email: { contains: query.q, mode: "insensitive" } } },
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
        orderBy: SORTS[query.sort ?? "oldest"],
        include: {
          donor: { select: { id: true, name: true, email: true } },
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
