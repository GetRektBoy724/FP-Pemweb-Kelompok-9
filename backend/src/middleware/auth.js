import { prisma } from "../lib/prisma.js";

export async function requireAuth(req, res, next) {
  const userId = req.session?.userId;
  if (!userId) {
    return res.status(401).json({ message: "Login diperlukan" });
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { organization: true },
    });
    if (!user || user.status !== "ACTIVE") {
      req.session = null;
      return res.status(401).json({ message: "Sesi tidak valid, silakan login ulang" });
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Login diperlukan" });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Akses ditolak untuk peran ini" });
    }
    next();
  };
}
