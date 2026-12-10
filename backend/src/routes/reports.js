import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { ok } from "../lib/response.js";
import { writeAudit, AUDIT_ACTIONS, AUDIT_ENTITY_TYPES } from "../lib/audit.js";
import { uploadSingle, fileUrl, removeUploaded } from "../lib/upload.js";
import { validate } from "../validators/schemas.js";
import { httpError } from "../lib/httpError.js";

// Di-mount di /api/campaigns/:id/reports (SEBELUM router campaigns milik B,
// lihat src/index.js), jadi file campaigns.js milik B tidak perlu disentuh.
// GET  / : publik: laporan penyaluran + ringkasan dana (terkumpul, tersalurkan, sisa)
// POST / : ORGANIZATION pemilik kampanye: tambah laporan (multipart, file opsional "evidence",
//          ATAU JSON evidenceUrl string https:///uploads/ — dua mode frontend)

const createSchema = z.object({
  amount: z.coerce.number().positive("Nominal penyaluran harus lebih dari 0"),
  purpose: z.string().trim().min(5, "Tujuan penyaluran minimal 5 karakter"),
  recipientOrPartner: z.string().trim().min(2, "Penerima/mitra wajib diisi"),
  reportDate: z.coerce
    .date({ message: "Tanggal laporan tidak valid" })
    .refine((d) => d <= new Date(), "Tanggal laporan tidak boleh di masa depan"),
  // Mode simulasi JSON: bukti berupa URL — https:// atau path /uploads/.
  evidenceUrl: z
    .string()
    .trim()
    .refine((v) => /^https:\/\//i.test(v) || /^\/uploads\//.test(v), {
      message: "Bukti harus URL https:// atau path /uploads/ hasil unggahan",
    })
    .optional(),
});

const PUBLIC_STATUSES = ["PUBLISHED", "CLOSED"];

async function fundSummary(db, campaignId) {
  // Berurutan (bukan Promise.all) karena juga dipanggil di dalam transaksi.
  const collected = await db.donation.aggregate({
    where: { campaignId, status: "VERIFIED" },
    _sum: { amount: true },
  });
  const disbursed = await db.disbursementReport.aggregate({
    where: { campaignId },
    _sum: { amount: true },
  });
  const totalCollected = Number(collected._sum.amount ?? 0);
  const totalDisbursed = Number(disbursed._sum.amount ?? 0);
  return { totalCollected, totalDisbursed, remaining: totalCollected - totalDisbursed };
}

const router = Router({ mergeParams: true });

router.get("/", async (req, res, next) => {
  try {
    const campaign = await prisma.campaign.findUnique({
      where: { id: req.params.id },
      select: { id: true, title: true, status: true, targetAmount: true },
    });
    if (!campaign || !PUBLIC_STATUSES.includes(campaign.status)) {
      return res.status(404).json({ message: "Kampanye tidak ditemukan" });
    }
    const [reports, summary] = await Promise.all([
      prisma.disbursementReport.findMany({
        where: { campaignId: campaign.id },
        orderBy: { reportDate: "desc" },
      }),
      fundSummary(prisma, campaign.id),
    ]);
    res.json(ok({ campaign, summary, reports }));
  } catch (err) {
    next(err);
  }
});

router.post("/", requireAuth, requireRole("ORGANIZATION"), uploadSingle("evidence"), async (req, res, next) => {
  try {
    const data = validate(createSchema, req.body);

    const campaign = await prisma.campaign.findUnique({ where: { id: req.params.id } });
    if (!campaign) {
      removeUploaded(req.file);
      return res.status(404).json({ message: "Kampanye tidak ditemukan" });
    }
    if (campaign.organizationId !== req.user.organization?.id) {
      removeUploaded(req.file);
      return res.status(403).json({ message: "Kampanye ini bukan milik organisasi Anda" });
    }
    if (!PUBLIC_STATUSES.includes(campaign.status)) {
      removeUploaded(req.file);
      return res.status(422).json({
        message: `Kampanye berstatus ${campaign.status}, laporan penyaluran belum bisa dibuat`,
      });
    }

    const report = await prisma.$transaction(async (tx) => {
      // Kunci baris kampanye supaya dua laporan yang dikirim barengan
      // tidak sama-sama lolos cek sisa dana.
      await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id = ${campaign.id} FOR UPDATE`;

      const summary = await fundSummary(tx, campaign.id);
      if (data.amount > summary.remaining) {
        throw httpError(
          422,
          `Nominal penyaluran melebihi sisa dana (sisa Rp${summary.remaining.toLocaleString("id-ID")})`
        );
      }

      const created = await tx.disbursementReport.create({
        data: {
          campaignId: campaign.id,
          amount: data.amount,
          purpose: data.purpose,
          recipientOrPartner: data.recipientOrPartner,
          evidenceUrl: req.file ? fileUrl(req.file) : data.evidenceUrl ?? null,
          reportDate: data.reportDate,
        },
      });
      await writeAudit(tx, {
        actorId: req.user.id,
        action: AUDIT_ACTIONS.REPORT_CREATE,
        entityType: AUDIT_ENTITY_TYPES.REPORT,
        entityId: created.id,
        detail: `Laporan penyaluran Rp${data.amount.toLocaleString("id-ID")} untuk "${campaign.title}"`,
      });
      return created;
    });

    res.status(201).json(ok(report));
  } catch (err) {
    removeUploaded(req.file);
    next(err);
  }
});

export default router;
