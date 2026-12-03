import { Router } from "express";

// TODO (Anggota C): /api/admin/audit — log aktivitas dengan filter
// actor/action/tanggal + pagination (ADMIN only).
// Kontrak: docs/Final_Project_RuangAksi.docx §5.4

const router = Router();

router.get("/", (_req, res) => {
  res.json({ data: { message: "TODO: audit routes (Anggota C)" } });
});

export default router;
