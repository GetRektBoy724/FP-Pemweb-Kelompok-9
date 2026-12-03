import { Router } from "express";

// TODO (Anggota C): /api/admin/donations — antrean verifikasi bukti donasi
// (filter status; default PROOF_SUBMITTED). Router ini di-mount di
// /api/admin/donations. Kontrak: docs/Final_Project_RuangAksi.docx §5.3

const router = Router();

router.get("/", (_req, res) => {
  res.json({ data: { message: "TODO: admin donations queue (Anggota C)" } });
});

export default router;
