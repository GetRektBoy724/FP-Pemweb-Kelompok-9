import { z } from "zod";

const idList = z
  .array(z.string().trim().min(1))
  .max(50, "Maksimal 50 relasi")
  .transform((ids) => [...new Set(ids)]);

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// ---------- ISSUE ----------
export const issueCreateSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter").max(150, "Judul maksimal 150 karakter"),
  slug: z.string().trim().toLowerCase().regex(slugRegex, "Slug hanya huruf kecil, angka, dan tanda hubung").max(80).optional(),
  category: z.string().trim().min(2, "Kategori minimal 2 karakter").max(50),
  summary: z.string().trim().min(10, "Ringkasan minimal 10 karakter").max(1000, "Ringkasan maksimal 1000 karakter"),
  location: z.string().trim().max(100).optional().nullable(),
  newsIds: idList.optional(),
});
export const issueUpdateSchema = issueCreateSchema.partial();

export const issueListQuerySchema = z.object({
  q: z.string().trim().optional(),
  category: z.string().trim().optional(),
  location: z.string().trim().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  sort: z.enum(["newest", "oldest", "title_asc", "title_desc"]).optional(),
});

// ---------- NEWS ----------
// Berita = metadata kurasi + tautan sumber. Ringkasan dibatasi 500 karakter
// supaya admin tidak menyalin isi artikel (spesifikasi §6.4).
const httpUrl = z
  .string()
  .trim()
  .url("URL sumber tidak valid")
  .refine((v) => /^https?:\/\//i.test(v), "URL sumber harus diawali http:// atau https://");

const publishedAt = z.coerce
  .date({ invalid_type_error: "Tanggal terbit tidak valid", required_error: "Tanggal terbit wajib diisi" })
  .refine((d) => d.getTime() <= Date.now() + 24 * 3600 * 1000, "Tanggal terbit tidak boleh di masa depan");

export const newsCreateSchema = z.object({
  title: z.string().trim().min(5, "Judul minimal 5 karakter").max(200),
  summary: z.string().trim().min(10, "Ringkasan minimal 10 karakter").max(500, "Ringkasan maksimal 500 karakter (jangan salin isi artikel)"),
  sourceName: z.string().trim().min(2, "Nama media wajib diisi").max(100),
  sourceUrl: httpUrl,
  publishedAt,
  issueIds: idList.optional(),
});
export const newsUpdateSchema = newsCreateSchema.partial();

export const newsListQuerySchema = z.object({
  q: z.string().trim().optional(),
  issueId: z.string().trim().optional(),
  source: z.string().trim().optional(),
  dari: z.coerce.date().optional(),
  sampai: z.coerce.date().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  sort: z.enum(["newest", "oldest", "title_asc", "title_desc"]).optional(),
});

export const contentStatusSchema = z.object({
  status: z.enum(["PUBLISHED", "ARCHIVED"], {
    errorMap: () => ({ message: "Status harus PUBLISHED atau ARCHIVED" }),
  }),
});
