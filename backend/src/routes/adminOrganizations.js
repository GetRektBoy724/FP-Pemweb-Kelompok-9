import { Router } from "express";

// TODO (Anggota A): /api/admin/organizations —
//   GET  /            — list + filter status + pagination
//   POST /:id/verify  — PENDING → VERIFIED + audit log
//   POST /:id/reject  — PENDING → REJECTED + alasan + audit log
// Kontrak: docs/Final_Project_RuangAksi.docx §5.1

const router = Router();

router.get("/", (_req, res) => {
  res.json({ data: { message: "TODO: admin organizations list (Anggota A)" } });
});

export default router;
