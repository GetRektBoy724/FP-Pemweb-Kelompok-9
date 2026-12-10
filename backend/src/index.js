import "dotenv/config";
import path from "node:path";
import express from "express";
import cookieParser from "cookie-parser";
import cookieSession from "cookie-session";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

const app = express();
const PORT = process.env.PORT ?? 3000;

if (!process.env.SESSION_SECRET) {
  console.error("SESSION_SECRET wajib diisi — salin backend/.env.example ke backend/.env");
  process.exit(1);
}

app.use(express.json());
app.use(cookieParser());
app.use(
  cookieSession({
    name: "ruangaksi-session",
    secret: process.env.SESSION_SECRET,
    maxAge: 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: "lax",
  })
);

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? "uploads";
// File unggahan: nosniff mencegah browser menebak tipe; PDF dipaksa
// di-download (attachment) supaya JS tertanam di PDF tidak jalan same-origin.
app.use(
  "/uploads",
  express.static(path.resolve(UPLOAD_DIR), {
    setHeaders: (res, filePath) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      if (filePath.endsWith(".pdf")) {
        res.setHeader("Content-Disposition", "attachment");
      }
    },
  })
);
// Nosniff global untuk semua respons API.
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
});

// Cek kesehatan server + database
import { prisma } from "./lib/prisma.js";
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ data: { status: "ok", database: "connected" } });
  } catch {
    res.status(500).json({ message: "Database tidak terhubung" });
  }
});

// ===== ROUTES =====
// Stub per domain — implementasi oleh pemilik domain (lihat routes/README.md).
import authRoutes, { meHandler } from "./routes/auth.js";
import { requireAuth } from "./middleware/auth.js";
import organizationsRoutes from "./routes/organizations.js";
import adminOrganizationsRoutes from "./routes/adminOrganizations.js";
import { issueRouter, newsRouter } from "./routes/content.js";
import campaignsRoutes from "./routes/campaigns.js";
import reportsRoutes from "./routes/reports.js";
import donationsRoutes from "./routes/donations.js";
import adminDonationsRoutes from "./routes/adminDonations.js";
import myDonationsRoutes from "./routes/myDonations.js";
import dashboardRoutes from "./routes/dashboard.js";
import auditRoutes from "./routes/audit.js";

app.use("/api/auth", authRoutes);
app.get("/api/me", requireAuth, meHandler);
app.use("/api/organizations", organizationsRoutes);
app.use("/api/admin/organizations", adminOrganizationsRoutes);
app.use("/api/issues", issueRouter);
app.use("/api/news", newsRouter);
// Laporan penyaluran (Anggota C) dipasang sebelum router campaigns (B)
app.use("/api/campaigns/:id/reports", reportsRoutes);
app.use("/api/campaigns", campaignsRoutes);
app.use("/api/donations", donationsRoutes);
app.use("/api/admin/donations", adminDonationsRoutes);
app.use("/api/my-donations", myDonationsRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/admin/audit", auditRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`RuangAksi backend berjalan di http://localhost:${PORT}`);
});
