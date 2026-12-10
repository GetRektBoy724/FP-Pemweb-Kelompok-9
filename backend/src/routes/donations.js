import { Router } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { ok, listMeta, parseListQuery } from "../lib/response.js";
import { writeAudit, AUDIT_ACTIONS, AUDIT_ENTITY_TYPES } from "../lib/audit.js";
import { uploadSingle, fileUrl, removeUploaded } from "../lib/upload.js";
import { validate } from "../validators/schemas.js";
import { httpError } from "../lib/httpError.js";

// Di-mount di /api/donations
// GET    /                : daftar donasi VERIFIED (publik), ?campaignId=
// POST   /                : DONOR buat donasi + alokasi (induk-detail, satu transaksi)
// GET    /:id             : detail donasi (pemilik atau ADMIN)
// POST   /:id/proof       : DONOR upload bukti transfer: PENDING → PROOF_SUBMITTED
// POST   /:id/verify      : ADMIN: PROOF_SUBMITTED → VERIFIED (transaksi bintang §3.2)
// POST   /:id/reject      : ADMIN: PROOF_SUBMITTED → REJECTED + alasan wajib
// Riwayat milik user: routes/myDonations.js | antrean admin: routes/adminDonations.js

const ALLOCATION_TYPES = ["WILDLIFE", "COMMUNITY", "FOREST", "CIVIC", "OTHER"];

const allocationSchema = z.object({
  type: z.enum(ALLOCATION_TYPES, { message: "Jenis alokasi tidak valid" }),
  amount: z.coerce.number().positive("Nominal alokasi harus lebih dari 0"),
  note: z.string().trim().max(200, "Catatan maksimal 200 karakter").optional(),
});

const createSchema = z.object({
  campaignId: z.string().min(1, "Kampanye wajib dipilih"),
  amount: z.coerce
    .number({ message: "Nominal donasi harus angka" })
    .min(10000, "Donasi minimal Rp10.000")
    .max(1000000000, "Donasi maksimal Rp1.000.000.000"),
  allocations: z.array(allocationSchema).max(5, "Maksimal 5 alokasi").optional(),
  referenceCode: z.string().trim().min(6, "Kode referensi minimal 6 karakter").max(40, "Kode referensi maksimal 40 karakter").optional(),
});

const rejectSchema = z.object({
  reason: z.string().trim().min(5, "Alasan penolakan wajib diisi (minimal 5 karakter)"),
});

// Bukti transfer dari frontend (mode simulasi): URL string — https:// atau
// path /uploads/ hasil unggahan. Multipart file tetap didukung di sampingnya.
const proofUrlSchema = z
  .string()
  .trim()
  .refine((v) => /^https:\/\//i.test(v) || /^\/uploads\//.test(v), {
    message: "Bukti harus URL https:// atau path /uploads/ hasil unggahan",
  });

const publicListSchema = z.object({
  campaignId: z.string().optional(),
});

function rupiah(value) {
  return "Rp" + Number(value).toLocaleString("id-ID");
}

// Kode unik yang ditulis donatur di berita transfer. Kolomnya @unique di DB,
// jadi kalau (sangat jarang) bentrok, Prisma lempar P2002 → 409.
function makeReferenceCode() {
  return "RA-" + Date.now().toString(36).toUpperCase() + "-" + crypto.randomBytes(3).toString("hex").toUpperCase();
}

const router = Router();

// ===== Publik: donasi terverifikasi (untuk halaman detail kampanye) =====
router.get("/", async (req, res, next) => {
  try {
    const query = validate(publicListSchema, req.query);
    const { page, limit, skip } = parseListQuery(req.query);
    const where = {
      status: "VERIFIED",
      ...(query.campaignId ? { campaignId: query.campaignId } : {}),
    };
    const [total, donations] = await prisma.$transaction([
      prisma.donation.count({ where }),
      prisma.donation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { verifiedAt: "desc" },
        select: {
          id: true,
          amount: true,
          verifiedAt: true,
          donor: { select: { name: true } },
          campaign: { select: { id: true, title: true } },
        },
      }),
    ]);
    res.json(ok(donations, listMeta({ page, limit, total })));
  } catch (err) {
    next(err);
  }
});

// ===== Buat donasi =====
router.post("/", requireAuth, requireRole("DONOR"), async (req, res, next) => {
  try {
    const data = validate(createSchema, req.body);

    const campaign = await prisma.campaign.findUnique({ where: { id: data.campaignId } });
    if (!campaign) {
      return res.status(404).json({ message: "Kampanye tidak ditemukan" });
    }
    if (campaign.status !== "PUBLISHED") {
      return res.status(422).json({
        message: `Kampanye berstatus ${campaign.status}, tidak menerima donasi`,
      });
    }
    const now = new Date();
    if (now < campaign.startAt || now > campaign.endAt) {
      return res.status(422).json({ message: "Kampanye berada di luar periode donasi" });
    }

    // Tanpa rincian alokasi → satu alokasi penuh sesuai kategori kampanye.
    const allocations = data.allocations?.length
      ? data.allocations
      : [{ type: campaign.category, amount: data.amount, note: "Alokasi penuh sesuai kategori kampanye" }];

    // Induk-detail dalam SATU transaksi: donasi + semua alokasinya ditulis dulu,
    // baru total alokasi dicek. Kalau melebihi nominal, error dilempar dan
    // Prisma me-rollback semuanya (termasuk donasi induknya).
    // Donatur boleh membawa kode referensi sendiri (B.1: P2002 → 409 bila
    // bentrok); tanpa itu server membuat kode acak.
    const donation = await prisma.$transaction(async (tx) => {
      const created = await tx.donation.create({
        data: {
          donorId: req.user.id,
          campaignId: campaign.id,
          amount: data.amount,
          referenceCode: data.referenceCode ?? makeReferenceCode(),
          status: "PENDING",
        },
      });

      for (const a of allocations) {
        await tx.donationAllocation.create({
          data: { donationId: created.id, type: a.type, amount: a.amount, note: a.note ?? null },
        });
      }

      const sum = await tx.donationAllocation.aggregate({
        where: { donationId: created.id },
        _sum: { amount: true },
      });
      const totalAllocated = Number(sum._sum.amount ?? 0);
      if (totalAllocated > data.amount) {
        throw httpError(422, "Total alokasi melebihi nominal donasi", {
          allocations: `Total alokasi ${rupiah(totalAllocated)} > nominal ${rupiah(data.amount)}`,
        });
      }

      return tx.donation.findUnique({
        where: { id: created.id },
        include: { allocations: true },
      });
    });

    res.status(201).json(ok(donation));
  } catch (err) {
    next(err);
  }
});

// ===== Detail donasi (pemilik atau admin) =====
router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const donation = await prisma.donation.findUnique({
      where: { id: req.params.id },
      include: {
        allocations: true,
        campaign: { select: { id: true, title: true, status: true } },
        donor: { select: { id: true, name: true, email: true } },
      },
    });
    // Donasi orang lain dibalas 404, bukan 403, supaya id-nya tidak bisa ditebak-tebak.
    if (!donation || (donation.donorId !== req.user.id && req.user.role !== "ADMIN")) {
      return res.status(404).json({ message: "Donasi tidak ditemukan" });
    }
    res.json(ok(donation));
  } catch (err) {
    next(err);
  }
});

// ===== Upload bukti transfer =====
// Dua mode, sesuai dua versi frontend (Lampiran C meratifikasi keduanya):
//   multipart  : file JPG/PNG/PDF ≤2MB → disimpan di /uploads (multer)
//   JSON       : { proofUrl } berupa URL https:// atau path /uploads/
router.post("/:id/proof", requireAuth, requireRole("DONOR"), uploadSingle("proof"), async (req, res, next) => {
  try {
    // JSON mode: bukti simulasi dari form DonateForm/MyDonations.
    if (!req.file) {
      const jsonUrl = typeof req.body?.proofUrl === "string" ? req.body.proofUrl : undefined;
      if (!jsonUrl) {
        return res.status(422).json({
          message: "Validasi gagal",
          errors: { proof: "Sertakan file bukti atau field proofUrl (URL https:// atau /uploads/)" },
        });
      }
      const parsed = validate(z.object({ proofUrl: proofUrlSchema }), req.body);

      const donation = await prisma.donation.findUnique({ where: { id: req.params.id } });
      if (!donation || donation.donorId !== req.user.id) {
        return res.status(404).json({ message: "Donasi tidak ditemukan" });
      }
      const { count } = await prisma.donation.updateMany({
        where: { id: donation.id, donorId: req.user.id, status: "PENDING" },
        data: { status: "PROOF_SUBMITTED", proofUrl: parsed.proofUrl },
      });
      if (count === 0) {
        return res.status(409).json({
          message: `Donasi berstatus ${donation.status}, bukti tidak dapat dikirim`,
        });
      }
      return res.json(ok(await prisma.donation.findUnique({ where: { id: donation.id } })));
    }

    const donation = await prisma.donation.findUnique({ where: { id: req.params.id } });
    if (!donation || donation.donorId !== req.user.id) {
      removeUploaded(req.file);
      return res.status(404).json({ message: "Donasi tidak ditemukan" });
    }

    // Status-guard: hanya donasi PENDING yang boleh menerima bukti.
    const { count } = await prisma.donation.updateMany({
      where: { id: donation.id, donorId: req.user.id, status: "PENDING" },
      data: { status: "PROOF_SUBMITTED", proofUrl: fileUrl(req.file) },
    });
    if (count === 0) {
      removeUploaded(req.file);
      return res.status(409).json({
        message: `Donasi berstatus ${donation.status}, bukti tidak dapat diunggah`,
      });
    }

    const updated = await prisma.donation.findUnique({ where: { id: donation.id } });
    res.json(ok(updated));
  } catch (err) {
    removeUploaded(req.file);
    next(err);
  }
});

// ===== VERIFIKASI: transaksi bintang §3.2 =====
// updateMany bersyarat (status-guard) + audit log + rekalkulasi dana dalam
// SATU prisma.$transaction. Kalau admin klik verify dua kali (atau dua admin
// barengan), hanya satu updateMany yang dapat count = 1; sisanya count = 0 → 409.
// Total dana kampanye selalu dihitung ulang dari SUM donasi VERIFIED, jadi
// tidak mungkin terhitung ganda.
router.post("/:id/verify", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const donation = await prisma.donation.findUnique({
      where: { id: req.params.id },
      include: { campaign: { select: { id: true, title: true } } },
    });
    if (!donation) {
      return res.status(404).json({ message: "Donasi tidak ditemukan" });
    }

    const result = await prisma.$transaction(async (tx) => {
      const { count } = await tx.donation.updateMany({
        where: { id: donation.id, status: "PROOF_SUBMITTED" },
        data: { status: "VERIFIED", verifiedAt: new Date() },
      });
      if (count === 0) {
        return { conflict: true };
      }

      await writeAudit(tx, {
        actorId: req.user.id,
        action: AUDIT_ACTIONS.DONATION_VERIFY,
        entityType: AUDIT_ENTITY_TYPES.DONATION,
        entityId: donation.id,
        detail: `Donasi ${donation.referenceCode} sebesar ${rupiah(donation.amount)} untuk "${donation.campaign.title}" diverifikasi`,
      });

      const total = await tx.donation.aggregate({
        where: { campaignId: donation.campaignId, status: "VERIFIED" },
        _sum: { amount: true },
      });
      const updated = await tx.donation.findUnique({ where: { id: donation.id } });
      return { conflict: false, donation: updated, campaignTotal: Number(total._sum.amount ?? 0) };
    });

    if (result.conflict) {
      const current = await prisma.donation.findUnique({
        where: { id: donation.id },
        select: { status: true },
      });
      return res.status(409).json({
        message: `Donasi berstatus ${current?.status ?? "tidak valid"}, tidak dapat diverifikasi`,
      });
    }

    res.json(ok({ ...result.donation, campaignTotal: result.campaignTotal }));
  } catch (err) {
    next(err);
  }
});

// ===== Tolak bukti transfer =====
router.post("/:id/reject", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const data = validate(rejectSchema, req.body);
    const donation = await prisma.donation.findUnique({ where: { id: req.params.id } });
    if (!donation) {
      return res.status(404).json({ message: "Donasi tidak ditemukan" });
    }

    const result = await prisma.$transaction(async (tx) => {
      const { count } = await tx.donation.updateMany({
        where: { id: donation.id, status: "PROOF_SUBMITTED" },
        data: { status: "REJECTED", rejectionReason: data.reason },
      });
      if (count === 0) {
        return { conflict: true };
      }
      await writeAudit(tx, {
        actorId: req.user.id,
        action: AUDIT_ACTIONS.DONATION_REJECT,
        entityType: AUDIT_ENTITY_TYPES.DONATION,
        entityId: donation.id,
        detail: `Donasi ${donation.referenceCode} ditolak: ${data.reason}`,
      });
      const updated = await tx.donation.findUnique({ where: { id: donation.id } });
      return { conflict: false, donation: updated };
    });

    if (result.conflict) {
      return res.status(409).json({
        message: `Donasi berstatus ${donation.status}, tidak dapat ditolak`,
      });
    }
    res.json(ok(result.donation));
  } catch (err) {
    next(err);
  }
});

export default router;
