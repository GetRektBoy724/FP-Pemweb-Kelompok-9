import fs from "node:fs";
import crypto from "node:crypto";
import multer from "multer";

// Upload file (bukti transfer & bukti penyaluran).
// Nama file dibuat acak + ekstensi dari mimetype, jadi nama asli dari user
// tidak pernah dipakai (aman dari path traversal / file .html menyamar).

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? "uploads";
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "application/pdf": ".pdf",
};

const uploader = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, crypto.randomUUID() + ALLOWED[file.mimetype]),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED[file.mimetype]) return cb(null, true);
    const err = new Error("File harus berupa JPG, PNG, atau PDF");
    err.status = 422;
    cb(err);
  },
});

// Middleware upload satu file. Error multer diubah jadi 422 supaya
// errorHandler tidak membalas 500.
export function uploadSingle(field) {
  const handler = uploader.single(field);
  return (req, res, next) => {
    handler(req, res, (err) => {
      if (!err) return next();
      if (err.code === "LIMIT_FILE_SIZE") {
        err.message = "Ukuran file maksimal 2 MB";
      }
      err.status = err.status ?? 422;
      next(err);
    });
  };
}

export function fileUrl(file) {
  return `/uploads/${file.filename}`;
}

// Hapus file yang terlanjur tersimpan kalau request-nya gagal.
export function removeUploaded(file) {
  if (file?.path) fs.unlink(file.path, () => {});
}
