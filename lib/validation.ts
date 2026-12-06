import { z } from "zod";
import {
  BROKEN_LINK_STATUSES,
  CATEGORY_STATUSES,
  ENTITY_CATEGORIES,
  PATTERN_TYPES,
  PLATFORMS,
  REPLY_STATUSES
} from "./types";

const HTTP_URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .max(1000, "Tautan terlalu panjang (maksimal 1000 karakter).")
  .refine(
    (val) => {
      if (!HTTP_URL_REGEX.test(val)) return false;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Tautan harus memakai protokol http:// atau https:// yang valid." }
  );

export const optionalSafeHttpUrlSchema = z
  .string()
  .trim()
  .max(1000, "Tautan terlalu panjang.")
  .optional()
  .or(z.literal(""))
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Format URL tidak valid. Gunakan awalan http:// atau https://." }
  );

export const reportCodeSchema = z
  .string()
  .trim()
  .regex(/^VLD-\d{8}-\d{4}$/, "Format kode laporan tidak valid.");

export function sanitizePlainText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n/g, "\n")
    .trim();
}

export const checkClaimSchema = z.object({
  platform: z.enum(PLATFORMS, {
    errorMap: () => ({ message: "Pilih platform media sosial yang valid." })
  }),
  source_account: z
    .string()
    .trim()
    .max(120, "Nama/handle akun maksimal 120 karakter.")
    .optional()
    .default(""),
  source_url: optionalSafeHttpUrlSchema.default(""),
  claim_title: z
    .string()
    .trim()
    .min(6, "Ringkasan klaim minimal 6 karakter.")
    .max(255, "Ringkasan klaim maksimal 255 karakter."),
  claim_text: z
    .string()
    .trim()
    .min(12, "Teks narasi klaim minimal 12 karakter.")
    .max(5000, "Teks narasi klaim maksimal 5000 karakter.")
});

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  offset: z.coerce.number().int().min(0).max(5000).default(0),
  q: z.string().trim().max(150).optional().default(""),
  category: z.string().trim().max(64).optional().default("ALL"),
  platform: z.string().trim().max(32).optional().default("ALL")
});

export const rightOfReplySchema = z.object({
  repository_id: z.coerce.number().int().positive("ID laporan tidak valid."),
  sender_name: z
    .string()
    .trim()
    .min(2, "Nama pengaju minimal 2 karakter.")
    .max(120, "Nama pengaju maksimal 120 karakter."),
  sender_contact: z
    .string()
    .trim()
    .min(4, "Kontak pengaju minimal 4 karakter.")
    .max(120, "Kontak pengaju maksimal 120 karakter."),
  clarification_text: z
    .string()
    .trim()
    .min(20, "Uraian klarifikasi minimal 20 karakter.")
    .max(3000, "Uraian klarifikasi maksimal 3000 karakter."),
  supporting_evidence_url: safeHttpUrlSchema
});

export const brokenLinkReportSchema = z.object({
  repository_id: z.coerce.number().int().positive("ID laporan tidak valid."),
  broken_url: safeHttpUrlSchema,
  visitor_note: z
    .string()
    .trim()
    .max(255, "Catatan maksimal 255 karakter.")
    .optional()
    .default("")
});

export const adminLoginSchema = z.object({
  username: z.string().trim().min(1, "Username wajib diisi.").max(80),
  password: z.string().min(1, "Password wajib diisi.").max(200)
});

export const adminVerifySchema = z
  .object({
    id: z.coerce.number().int().positive(),
    action: z.enum(["PUBLISH", "UPDATE_DRAFT", "ARCHIVE_DELETE"]),
    claim_title: z.string().trim().min(6).max(255).optional(),
    claim_text: z.string().trim().min(10).max(5000).optional(),
    category_status: z.enum(CATEGORY_STATUSES).optional(),
    verification_summary: z.string().trim().max(4000).optional(),
    evidence_links: z.array(safeHttpUrlSchema).max(10).optional()
  })
  .superRefine((data, ctx) => {
    if (data.action === "PUBLISH") {
      if (!data.category_status) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["category_status"],
          message: "Kategori status final wajib dipilih sebelum terbit."
        });
      }
      if (!data.verification_summary || data.verification_summary.trim().length < 20) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["verification_summary"],
          message: "Ringkasan verifikasi minimal 20 karakter sebelum terbit."
        });
      }
      if (!data.evidence_links || data.evidence_links.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["evidence_links"],
          message: "Wajib menyertakan minimal 2 tautan bukti kredibel untuk menerbitkan laporan."
        });
      }
    }
  });

export const adminMergeSchema = z.object({
  primary_id: z.coerce.number().int().positive(),
  duplicate_ids: z
    .array(z.coerce.number().int().positive())
    .min(1, "Minimal 1 laporan duplikat untuk digabung.")
    .max(30),
  publish_now: z.boolean().default(true),
  claim_title: z.string().trim().min(6).max(255),
  category_status: z.enum(CATEGORY_STATUSES),
  verification_summary: z
    .string()
    .trim()
    .min(20, "Ringkasan verifikasi minimal 20 karakter.")
    .max(4000),
  evidence_links: z
    .array(safeHttpUrlSchema)
    .min(2, "Minimal 2 tautan bukti kredibel wajib diisi.")
    .max(10)
});

export const adminPatternSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  keyword_or_pattern: z.string().trim().min(2).max(120),
  category_type: z.enum(PATTERN_TYPES),
  weight_score: z.coerce.number().int().min(0).max(100).default(15),
  is_active: z.boolean().default(true)
});

export const adminDirectorySchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  entity_name: z.string().trim().min(2).max(160),
  entity_category: z.enum(ENTITY_CATEGORIES),
  platform: z.enum(PLATFORMS),
  official_handle: z.string().trim().min(2).max(120),
  official_url: safeHttpUrlSchema,
  description: z.string().trim().max(500).optional().default(""),
  is_verified: z.boolean().default(true)
});

export const adminReplyUpdateSchema = z.object({
  id: z.coerce.number().int().positive(),
  review_status: z.enum(REPLY_STATUSES),
  admin_note: z.string().trim().min(5, "Catatan redaksi minimal 5 karakter.").max(1000)
});

export const adminBrokenLinkUpdateSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(BROKEN_LINK_STATUSES),
  replacement_url: optionalSafeHttpUrlSchema.default("")
});

export const adminReportQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2020).max(2100),
  format: z.enum(["json", "csv"]).optional().default("json")
});

