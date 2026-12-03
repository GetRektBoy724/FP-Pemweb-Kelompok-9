import { Router } from "express";

// TODO (Anggota A): /api/organizations/register (→ PENDING),
// /api/admin/organizations (list + filter + pagination),
// /:id/verify, /:id/reject (PENDING → VERIFIED/REJECTED + audit log).
// Kontrak: docs/Final_Project_RuangAksi.docx §5.1

const router = Router();

router.get("/", (_req, res) => {
  res.json({ data: { message: "TODO: organizations routes (Anggota A)" } });
});

export default router;
