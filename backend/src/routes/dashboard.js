import { Router } from "express";

// TODO (Anggota C): /api/dashboard/summary (ringkasan per role),
// /api/dashboard/trending (dari data internal: berita terbit +
// aktivitas kampanye 7 hari — jangan disebut tren real-time).
// Kontrak: docs/Final_Project_RuangAksi.docx §5.4

const router = Router();

router.get("/summary", (_req, res) => {
  res.json({ data: { message: "TODO: dashboard routes (Anggota C)" } });
});

export default router;
