// Error handler terpusat — kontrak error: { message, errors? }
// Dipasang paling akhir di src/index.js.

export function notFoundHandler(req, _res, next) {
  const err = new Error(`Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`);
  err.status = 404;
  next(err);
}

export function errorHandler(err, _req, res, _next) {
  // P2002 = unique constraint violation → 409 (aturan R3)
  if (err.code === "P2002") {
    return res.status(409).json({
      message: "Data sudah ada / bertentangan dengan data tersimpan",
    });
  }
  // P2025 = record tidak ditemukan → 404
  if (err.code === "P2025") {
    return res.status(404).json({ message: "Data tidak ditemukan" });
  }
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    message: err.message || "Terjadi kesalahan server",
    ...(err.errors ? { errors: err.errors } : {}),
  });
}
