export const CATEGORY_STATUSES = [
  "TERVERIFIKASI",
  "KONTEKS_KELIRU",
  "MENYESATKAN",
  "MANIPULASI",
  "SATIRE",
  "BELUM_TERVERIFIKASI"
] as const;

export type CategoryStatus = (typeof CATEGORY_STATUSES)[number];

export const PLATFORMS = [
  "Instagram",
  "TikTok",
  "X",
  "Facebook",
  "YouTube",
  "WhatsApp",
  "Situs Web",
  "Lainnya"
] as const;

export type PlatformType = (typeof PLATFORMS)[number];

export const PATTERN_TYPES = [
  "KATA_PEMICU",
  "URL_SHORTENER",
  "DOMAIN_RESMI"
] as const;

export type PatternCategoryType = (typeof PATTERN_TYPES)[number];

export const ENTITY_CATEGORIES = [
  "Pemerintah",
  "Kesehatan",
  "Keuangan",
  "Media Pers",
  "Layanan Publik"
] as const;

export type EntityCategory = (typeof ENTITY_CATEGORIES)[number];

export const REPLY_STATUSES = [
  "MENUNGGU",
  "DITERIMA_DAN_DIKOREKSI",
  "DITOLAK"
] as const;

export type ReplyReviewStatus = (typeof REPLY_STATUSES)[number];

export const BROKEN_LINK_STATUSES = [
  "TERBUKA",
  "SELESAI_DIPERBARUI"
] as const;

export type BrokenLinkStatus = (typeof BROKEN_LINK_STATUSES)[number];

export interface CategoryMeta {
  code: CategoryStatus;
  label: string;
  shortLabel: string;
  description: string;
  tone: "verified" | "warning" | "danger" | "info";
  badgeClass: string;
  borderClass: string;
}

export const CATEGORY_META: Record<CategoryStatus, CategoryMeta> = {
  TERVERIFIKASI: {
    code: "TERVERIFIKASI",
    label: "Terverifikasi (Fakta)",
    shortLabel: "TERVERIFIKASI",
    description:
      "Isi klaim cocok dengan dokumen resmi, rilis instansi berwenang, atau laporan media kredibel yang dapat ditelusuri.",
    tone: "verified",
    badgeClass: "bg-[#E8F5EE] text-[#0F5132] border-[#0F5132]",
    borderClass: "border-l-[#0F5132]"
  },
  KONTEKS_KELIRU: {
    code: "KONTEKS_KELIRU",
    label: "Konteks Keliru",
    shortLabel: "KONTEKS KELIRU",
    description:
      "Foto, video, kutipan, atau tautan asli dipakai ulang untuk peristiwa, waktu, atau lokasi yang berbeda dari kejadian sebenarnya.",
    tone: "warning",
    badgeClass: "bg-[#FEF3C7] text-[#92400E] border-[#92400E]",
    borderClass: "border-l-[#92400E]"
  },
  MENYESATKAN: {
    code: "MENYESATKAN",
    label: "Menyesatkan",
    shortLabel: "MENYESATKAN",
    description:
      "Klaim memuat potongan data yang dipelintir, informasi terpotong, atau kesimpulan yang menyimpang dari sumber rujukan.",
    tone: "warning",
    badgeClass: "bg-[#FEF3C7] text-[#92400E] border-[#92400E]",
    borderClass: "border-l-[#92400E]"
  },
  MANIPULASI: {
    code: "MANIPULASI",
    label: "Manipulasi / Fabrikasi",
    shortLabel: "MANIPULASI",
    description:
      "Isi klaim, gambar, tautan, atau tangkapan layar dibuat fiktif, disunting untuk mengubah makna, atau mencatut nama instansi resmi.",
    tone: "danger",
    badgeClass: "bg-[#FEE2E2] text-[#991B1B] border-[#991B1B]",
    borderClass: "border-l-[#991B1B]"
  },
  SATIRE: {
    code: "SATIRE",
    label: "Satire / Parodi",
    shortLabel: "SATIRE",
    description:
      "Konten berasal dari parodi, humor, atau fiksi yang diedarkan ulang seolah-olah berita atau pengumuman sungguhan.",
    tone: "info",
    badgeClass: "bg-[#DBEAFE] text-[#1E40AF] border-[#1E40AF]",
    borderClass: "border-l-[#1E40AF]"
  },
  BELUM_TERVERIFIKASI: {
    code: "BELUM_TERVERIFIKASI",
    label: "Belum Terverifikasi",
    shortLabel: "BELUM TERVERIFIKASI",
    description:
      "Belum tersedia bukti primer atau konfirmasi resmi yang cukup untuk menyatakan klaim benar atau keliru.",
    tone: "info",
    badgeClass: "bg-[#DBEAFE] text-[#1E40AF] border-[#1E40AF]",
    borderClass: "border-l-[#1E40AF]"
  }
};

export interface DetectedTrigger {
  type:
    | "KATA_PEMICU"
    | "HURUF_KAPITAL"
    | "TANPA_SUMBER"
    | "URL_SHORTENER"
    | "TYPOSQUATTING"
    | "AKUN_TIRUAN"
    | "KONTEKS_BERBEDA";
  label: string;
  detail: string;
  weight: number;
  officialReferenceUrl?: string;
  officialHandle?: string;
}

export interface RepositoryRecord {
  id: number;
  report_code: string;
  platform: string;
  source_account: string | null;
  source_url: string | null;
  claim_title: string;
  claim_text: string;
  normalized_fingerprint: string;
  category_status: CategoryStatus;
  risk_score: number;
  detected_triggers: DetectedTrigger[];
  verification_summary: string | null;
  evidence_links: string[];
  check_count: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  checks_24h?: number;
  is_trending?: boolean;
}

export interface UserCheckRecord {
  id: number;
  repository_id: number | null;
  submitted_text: string;
  submitted_url: string | null;
  submitted_account: string | null;
  platform: string;
  initial_risk_score: number;
  checked_at: string;
}

export interface HeuristicPatternRecord {
  id: number;
  keyword_or_pattern: string;
  category_type: PatternCategoryType;
  weight_score: number;
  is_active: boolean;
  created_at: string;
}

export interface OfficialAccountRecord {
  id: number;
  entity_name: string;
  entity_category: string;
  platform: string;
  official_handle: string;
  official_url: string;
  description: string | null;
  is_verified: boolean;
  created_at: string;
}

export interface RightOfReplyRecord {
  id: number;
  repository_id: number;
  report_code?: string;
  claim_title?: string;
  sender_name: string;
  sender_contact: string;
  clarification_text: string;
  supporting_evidence_url: string;
  review_status: ReplyReviewStatus;
  admin_note: string | null;
  submitted_at: string;
}

export interface BrokenLinkReportRecord {
  id: number;
  repository_id: number;
  report_code?: string;
  claim_title?: string;
  evidence_links?: string[];
  broken_url: string;
  visitor_note: string | null;
  status: BrokenLinkStatus;
  reported_at: string;
}

export interface AdminAuditLogRecord {
  id: number;
  action_type: string;
  target_entity: string;
  target_id: string;
  action_detail: string;
  ip_hash: string | null;
  created_at: string;
}

export interface QuickReplySnippet {
  id: string;
  label: string;
  category: CategoryStatus;
  template: string;
}

export const QUICK_REPLY_SNIPPETS: QuickReplySnippet[] = [
  {
    id: "konteks-lama",
    label: "Foto/Video Lama Beda Konteks",
    category: "KONTEKS_KELIRU",
    template:
      "Berdasarkan penelusuran sumber primer dan arsip pemberitaan, visual atau tautan dalam klaim ini berasal dari peristiwa terdahulu yang tidak berkaitan dengan narasi yang beredar saat ini. Penilaian ini merujuk pada isi klaim dan bukti pembanding resmi."
  },
  {
    id: "pencatutan-instansi",
    label: "Pencatutan Nama Instansi Resmi",
    category: "MANIPULASI",
    template:
      "Instansi yang disebut dalam klaim tidak pernah menerbitkan pengumuman, program bantuan, atau tautan pendaftaran tersebut. Masyarakat dapat memeriksa informasi valid hanya melalui kanal resmi instansi terverifikasi."
  },
  {
    id: "suntingan-digital",
    label: "Manipulasi Suntingan Digital",
    category: "MANIPULASI",
    template:
      "Hasil perbandingan terhadap arsip publikasi asli menunjukkan adanya penyuntingan pada judul, tangkapan layar, atau kutipan sehingga mengubah isi berita yang sebenarnya."
  },
  {
    id: "satire-parodi",
    label: "Satire yang Disalahpahami",
    category: "SATIRE",
    template:
      "Konten tersebut pertama kali diterbitkan oleh kanal humor atau parodi sebagai karya fiksi. Penyebaran ulang tanpa keterangan parodi membuat isi klaim terbaca seperti berita resmi."
  },
  {
    id: "terkonfirmasi-fakta",
    label: "Klaim Terkonfirmasi Fakta",
    category: "TERVERIFIKASI",
    template:
      "Isi klaim sesuai dengan dokumen resmi instansi berwenang dan laporan terverifikasi dari media pers kredibel. Seluruh rujukan pembanding tercantum pada bagian bukti laporan ini."
  }
];

export function formatJakartaDateTime(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(date);

  const get = (type: string): string =>
    parts.find((p) => p.type === type)?.value || "00";

  return (
    get("day") +
    "/" +
    get("month") +
    "/" +
    get("year") +
    " " +
    get("hour") +
    ":" +
    get("minute") +
    " WIB"
  );
}

export function getJakartaDateStamp(dateInput: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(dateInput);

  const get = (type: string): string =>
    parts.find((p) => p.type === type)?.value || "00";

  return get("year") + get("month") + get("day");
}

export function safeParseJsonArray<T>(raw: string | T[] | null | undefined): T[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  const trimmedStart = str.replace(/^[\t\r\n]+/, "");
  const needsPrefix = /^[=+\-@]/.test(trimmedStart);
  const safeValue = needsPrefix ? "'" + str : str;
  const escaped = safeValue.replace(/"/g, '""');
  return '"' + escaped + '"';
}

