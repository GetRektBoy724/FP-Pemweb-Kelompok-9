import { Router } from "express";

// TODO (Anggota B): /api/issues, /api/news — CRUD + kurasi,
// relasi M2M IssueNews, list dengan search/filter/sort/pagination.
// Kontrak: docs/Final_Project_RuangAksi.docx §5.2

const router = Router();

router.get("/issues", (_req, res) => {
  res.json({ data: { message: "TODO: issues routes (Anggota B)" } });
});

router.get("/news", (_req, res) => {
  res.json({ data: { message: "TODO: news routes (Anggota B)" } });
});

export default router;
