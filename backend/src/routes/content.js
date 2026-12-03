import { Router } from "express";

// TODO (Anggota B): /api/issues dan /api/news — CRUD + kurasi,
// relasi M2M IssueNews, list dengan search/filter/sort/pagination.
// Dua router terpisah, di-mount eksplisit oleh index.js.
// Kontrak: docs/Final_Project_RuangAksi.docx §5.2

export const issueRouter = Router();

issueRouter.get("/", (_req, res) => {
  res.json({ data: { message: "TODO: issues routes (Anggota B)" } });
});

export const newsRouter = Router();

newsRouter.get("/", (_req, res) => {
  res.json({ data: { message: "TODO: news routes (Anggota B)" } });
});
