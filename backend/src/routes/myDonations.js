import { Router } from "express";

// TODO (Anggota C): /api/my-donations — riwayat donasi milik pengguna
// login (DONOR). Router ini di-mount langsung di /api/my-donations.
// Kontrak: docs/Final_Project_RuangAksi.docx §5.3

const router = Router();

router.get("/", (_req, res) => {
  res.json({ data: { message: "TODO: my-donations (Anggota C)" } });
});

export default router;
