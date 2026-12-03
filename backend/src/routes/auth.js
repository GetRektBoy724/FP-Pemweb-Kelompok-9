import { Router } from "express";

// TODO (Anggota A): /api/auth — register (donatur → ACTIVE), login
// (tolak PENDING/REJECTED dengan pesan jelas), logout, /api/me.
// Kontrak: docs/Final_Project_RuangAksi.docx §5.1

const router = Router();

router.get("/", (_req, res) => {
  res.json({ data: { message: "TODO: auth routes (Anggota A)" } });
});

export default router;
