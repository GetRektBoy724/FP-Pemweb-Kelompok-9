import { Router } from "express";

// TODO (Anggota C): /api/donations — create (kampanye PUBLISHED dalam
// periode saja), upload bukti, VERIFIKASI (transaksi bintang §3.2:
// updateMany status-guard + audit dalam SATU prisma.$transaction),
// reject. Router ini di-mount di /api/donations; /api/my-donations
// dan /api/admin/donations dipisah di router lain.
// Kontrak: docs/Final_Project_RuangAksi.docx §5.3

const router = Router();

router.get("/", (_req, res) => {
  res.json({ data: { message: "TODO: donations routes (Anggota C)" } });
});

export default router;
