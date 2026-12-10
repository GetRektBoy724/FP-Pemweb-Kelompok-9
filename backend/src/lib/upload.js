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

// Tanda tangan file (magic bytes) — dipakai SETELAH file tersimpan untuk
// memastikan isi file sesuai mimetype yang diklaim klien (multer menjalankan
// fileFilter sebelum isi file tersedia, jadi pemeriksaan isi harus di sini).
const MAGIC = {
  "image/jpeg": (buf) => buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  "image/png": (buf) =>
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47,
  "application/pdf": (buf) => buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46,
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

// Baca beberapa byte pertama file dan cocokkan dengan magic bytes mimetype.
function magicBytesOk(file) {
  const check = MAGIC[file.mimetype];
  if (!check) return false;
  const fd = fs.openSync(file.path, "r");
  try {
    const buf = Buffer.alloc(4);
    const read = fs.readSync(fd, buf, 0, 4, 0);
    return check(buf.subarray(0, read));
  } finally {
    fs.closeSync(fd);
  }
}

// Middleware upload satu file. Error multer diubah jadi 422 supaya
// errorHandler tidak membalas 500. Setelah file tersimpan, isi file
// diperiksa magic bytes-nya — file yang menyamar ditolak dan dihapus.
export function uploadSingle(field) {
  const handler = uploader.single(field);
  return (req, res, next) => {
    handler(req, res, (err) => {
      if (err) {
        if (err.code === "LIMIT_FILE_SIZE") {
          err.message = "Ukuran file maksimal 2 MB";
        }
        err.status = err.status ?? 422;
        return next(err);
      }
      if (req.file && !magicBytesOk(req.file)) {
        removeUploaded(req.file);
        const magicErr = new Error("Isi file tidak cocok dengan jenis file yang diklaim");
        magicErr.status = 422;
        return next(magicErr);
      }
      next();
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
