import { z } from "zod";

const CATEGORIES = ["WILDLIFE", "COMMUNITY", "FOREST", "CIVIC", "OTHER"];
const STATUSES = ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "PUBLISHED", "REJECTED", "WITHDRAWN", "CLOSED"];

// Decimal(14,2): maksimal 999.999.999.999,99
const targetAmount = z.coerce
  .number({ invalid_type_error: "Target dana harus berupa angka", required_error: "Target dana wajib diisi" })
  .positive("Target dana harus lebih besar dari nol")
  .max(999_999_999_999, "Target dana terlalu besar");

const date = (label) =>
  z.coerce.date({ invalid_type_error: `${label} tidak valid`, required_error: `${label} wajib diisi` });

export const campaignCreateSchema = z.object({
  issueId: z.string().trim().min(1, "Isu wajib dipilih"),
  title: z.string().trim().min(5, "Judul minimal 5 karakter").max(150, "Judul maksimal 150 karakter"),
  description: z.string().trim().min(30, "Deskripsi minimal 30 karakter (jelaskan tujuan, penerima manfaat, dan rincian penggunaan dana)").max(5000),
  category: z.enum(CATEGORIES, { errorMap: () => ({ message: `Kategori harus salah satu dari ${CATEGORIES.join(", ")}` }) }),
  targetAmount,
  startAt: date("Tanggal mulai"),
  endAt: date("Tanggal berakhir"),
});

export const campaignUpdateSchema = campaignCreateSchema.partial();

export const campaignRejectSchema = z.object({
  reason: z.string().trim().min(5, "Alasan penolakan wajib diisi (minimal 5 karakter)"),
});

// status boleh daftar dipisah koma: ?status=SUBMITTED,UNDER_REVIEW
const statusList = z
  .string()
  .optional()
  .transform((v) => (v ? v.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean) : undefined))
  .refine((arr) => !arr || arr.every((s) => STATUSES.includes(s)), {
    message: `Status harus salah satu dari ${STATUSES.join(", ")}`,
  });

export const campaignListQuerySchema = z.object({
  q: z.string().trim().optional(),
  issueId: z.string().trim().optional(),
  category: z.enum(CATEGORIES).optional(),
  status: statusList,
  mine: z.enum(["true", "false"]).optional(),
  sort: z.enum(["newest", "oldest", "title_asc", "title_desc", "ending_soon", "target_desc"]).optional(),
});
