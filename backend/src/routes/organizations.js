import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { ok } from "../lib/response.js";
import { writeAudit, AUDIT_ACTIONS, AUDIT_ENTITY_TYPES } from "../lib/audit.js";
import { validate } from "../validators/schemas.js";

// POST /api/organizations/register — user login mendaftarkan organisasi → PENDING.
// Role user dipromosikan ke ORGANIZATION. Endpoint admin verifikasi ada di
// src/routes/adminOrganizations.js (lihat file itu untuk kontrak lengkap).

const orgRegisterSchema = z.object({
  name: z.string().trim().min(2, "Nama organisasi minimal 2 karakter"),
  description: z.string().trim().min(10, "Deskripsi minimal 10 karakter"),
  // Hanya https — zod .url() menerima scheme apa pun (javascript:, data:) yang
  // jadi vektor XSS tersimpan bila frontend merendernya sebagai link.
  documentUrl: z.string()
    .trim()
    .url("URL dokumen tidak valid")
    .refine((v) => v.startsWith("https://"), "URL dokumen harus diawali https://")
    .optional(),
});

const router = Router();

// DONOR mendaftar; user yang sudah ORGANIZATION boleh masuk hanya untuk
// kena cek 409 "sudah terdaftar" (role dipromosikan pada pendaftaran pertama).
router.post("/register", requireAuth, requireRole("DONOR", "ORGANIZATION"), async (req, res, next) => {
  try {
    if (req.user.organization) {
      return res.status(409).json({ message: "Anda sudah terdaftar sebagai organisasi" });
    }
    const data = validate(orgRegisterSchema, req.body);

    const org = await prisma.$transaction(async (tx) => {
      const created = await tx.organization.create({
        data: {
          ownerId: req.user.id,
          name: data.name,
          description: data.description,
          documentUrl: data.documentUrl ?? null,
          verificationStatus: "PENDING",
        },
      });
      await tx.user.update({
        where: { id: req.user.id },
        data: { role: "ORGANIZATION" },
      });
      await writeAudit(tx, {
        actorId: req.user.id,
        action: AUDIT_ACTIONS.ORG_REGISTER,
        entityType: AUDIT_ENTITY_TYPES.ORGANIZATION,
        entityId: created.id,
        detail: `Organisasi "${created.name}" mendaftar (menunggu verifikasi)`,
      });
      return created;
    });

    res.status(201).json(ok(org));
  } catch (err) {
    next(err);
  }
});

export default router;
