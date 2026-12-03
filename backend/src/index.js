import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

const app = express();
const PORT = process.env.PORT ?? 3000;

app.use(express.json());
app.use(cookieParser());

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
import authRoutes from "./routes/auth.js";
import organizationsRoutes from "./routes/organizations.js";
import contentRoutes from "./routes/content.js";
import campaignsRoutes from "./routes/campaigns.js";
import donationsRoutes from "./routes/donations.js";
import dashboardRoutes from "./routes/dashboard.js";
import auditRoutes from "./routes/audit.js";

app.use("/api/auth", authRoutes);
app.use("/api/organizations", organizationsRoutes);
app.use("/api", contentRoutes);
app.use("/api/campaigns", campaignsRoutes);
app.use("/api/donations", donationsRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/admin/audit", auditRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`RuangAksi backend berjalan di http://localhost:${PORT}`);
});
