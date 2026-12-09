import { prisma } from "../lib/prisma.js";

// Seperti requireAuth, tetapi TIDAK menolak tamu: bila ada sesi valid,
// req.user diisi; bila tidak, lanjut sebagai guest. Dipakai endpoint publik
// yang tampilannya berbeda untuk ADMIN / organisasi pemilik.
export async function optionalAuth(req, _res, next) {
  const userId = req.session?.userId;
  if (!userId) return next();
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { organization: true },
    });
    if (user && user.status === "ACTIVE") req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
