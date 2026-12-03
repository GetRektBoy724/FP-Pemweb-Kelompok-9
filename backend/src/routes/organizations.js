import { Router } from "express";

// TODO (Anggota A): /api/organizations/register (→ PENDING).
// Router ini di-mount di /api/organizations.
// Endpoint admin dipisah di src/routes/adminOrganizations.js
// (di-mount di /api/admin/organizations):
//   GET  /                      — list + filter + pagination
//   POST /:id/verify            — PENDING → VERIFIED + audit log
//   POST /:id/reject            — PENDING → REJECTED + alasan + audit log
// Kontrak: docs/Final_Project_RuangAksi.docx §5.1

const router = Router();

router.post("/register", (_req, res) => {
  res.json({ data: { message: "TODO: organizations/register (Anggota A)" } });
});

export default router;
