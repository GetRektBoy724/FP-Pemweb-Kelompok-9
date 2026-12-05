import { Router } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { registerSchema, loginSchema, validate } from "../validators/schemas.js";

const router = Router();

function profile(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    organization: user.organization
      ? {
          id: user.organization.id,
          name: user.organization.name,
          verificationStatus: user.organization.verificationStatus,
        }
      : null,
  };
}

router.post("/register", async (req, res, next) => {
  try {
    const data = validate(registerSchema, req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      return res.status(409).json({ message: "Email sudah terdaftar" });
    }
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: await bcrypt.hash(data.password, 10),
        role: "DONOR",
        status: "ACTIVE",
      },
    });
    res.status(201).json({ data: profile(user) });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const data = validate(loginSchema, req.body);
    const user = await prisma.user.findUnique({
      where: { email: data.email },
      include: { organization: true },
    });
    if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
      return res.status(401).json({ message: "Email atau password salah" });
    }
    if (user.status === "PENDING") {
      return res.status(403).json({ message: "Akun menunggu persetujuan admin" });
    }
    if (user.status === "REJECTED") {
      return res.status(403).json({ message: "Akun ditolak oleh admin" });
    }
    if (user.role === "ORGANIZATION" && user.organization) {
      if (user.organization.verificationStatus === "PENDING") {
        return res.status(403).json({ message: "Organisasi masih menunggu verifikasi admin" });
      }
      if (user.organization.verificationStatus === "REJECTED") {
        return res.status(403).json({ message: "Verifikasi organisasi ditolak oleh admin" });
      }
    }
    req.session.userId = user.id;
    req.session.role = user.role;
    res.json({ data: profile(user) });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", (req, res) => {
  req.session = null;
  res.json({ data: { ok: true } });
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ data: profile(req.user) });
});

export function meHandler(req, res) {
  res.json({ data: profile(req.user) });
}

export default router;
