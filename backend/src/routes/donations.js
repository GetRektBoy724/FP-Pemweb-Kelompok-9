import { Router } from "express";

// TODO (Anggota C): /api/donations — create (kampanye PUBLISHED dalam
// periode saja), upload bukti, VERIFIKASI (transaksi bintang §3.2:
// status + audit + cek anti-ganda dalam SATU prisma.$transaction),
// reject, /my-donations, /api/admin/donations.
// Kontrak: docs/Final_Project_RuangAksi.docx §5.3

const router = Router();

router.get("/", (_req, res) => {
  res.json({ data: { message: "TODO: donations routes (Anggota C)" } });
});

export default router;
