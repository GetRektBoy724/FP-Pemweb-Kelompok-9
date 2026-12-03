import { Router } from "express";

// TODO (Anggota B): /api/campaigns — CRUD draft, state machine
// DRAFT→SUBMITTED→UNDER_REVIEW→PUBLISHED (+REJECTED/WITHDRAWN/CLOSED),
// aturan R1 (transisi sah saja), + laporan penyaluran.
// Kontrak: docs/Final_Project_RuangAksi.docx §5.3

const router = Router();

router.get("/", (_req, res) => {
  res.json({ data: { message: "TODO: campaigns routes (Anggota B)" } });
});

export default router;
