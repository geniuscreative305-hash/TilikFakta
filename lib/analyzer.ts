import crypto from "crypto";
import {
  DetectedTrigger,
  HeuristicPatternRecord,
  OfficialAccountRecord,
  RepositoryRecord,
  getJakartaDateStamp
} from "./types";

const SLANG_MAP: Record<string, string> = {
  yg: "yang",
  tdk: "tidak",
  gak: "tidak",
  ga: "tidak",
  ngga: "tidak",
  nggak: "tidak",
  gk: "tidak",
  sdh: "sudah",
  udh: "sudah",
  dah: "sudah",
  bkn: "bukan",
  dgn: "dengan",
  dg: "dengan",
  utk: "untuk",
  tuk: "untuk",
  krn: "karena",
  karna: "karena",
  jgn: "jangan",
  blm: "belum",
  dlm: "dalam",
  dpt: "dapat",
  org: "orang",
  bgt: "banget",
  kl: "kalau",
  klo: "kalau",
  sm: "sama",
  spy: "supaya",
  dr: "dari",
  pd: "pada",
  tsb: "tersebut",
  tgl: "tanggal",
  info2: "info",
  sebarkan2: "sebarkan",
  grtis: "gratis",
  resm1: "resmi"
};

const DEFAULT_SHORTENERS = [
  "bit.ly",
  "tinyurl.com",
  "s.id",
  "cutt.ly",
  "t.co",
  "rb.gy",
  "is.gd",
  "ow.ly"
];

const DEFAULT_OFFICIAL_DOMAINS = [
  "kompas.com",
  "tempo.co",
  "detik.com",
  "antaranews.com",
  "cnnindonesia.com",
  "kemkes.go.id",
  "komdigi.go.id",
  "bmkg.go.id",
  "bi.go.id",
  "bpom.go.id"
];

function decodeLeetspeakToken(token: string): string {
  // Only decode digits inside tokens that also contain letters (e.g. h0ax, gr4tis, b4ntuan)
  if (!/[a-z]/.test(token) || !/[013457]/.test(token)) {
    return token;
  }
  return token
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/7/g, "t");
}

export function canonicalizeText(raw: string): string {
  if (!raw) return "";
  const lower = raw
    .normalize("NFKC")
    .toLowerCase()
    // Strip decorative chains (===, ***, ~~~, ---, !!!, bullet glyphs)
    .replace(/[=*~_#|•▪►◆▶★☆✨🔥🚨⚠️📢❗❓]+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!lower) return "";

  const tokens = lower.split(" ").map((rawToken) => {
    const leetDecoded = decodeLeetspeakToken(rawToken);
    // Reduce stretched letters like "gratiissss" -> "gratiis" (keep max 2)
    const compacted = leetDecoded.replace(/([a-z])\1{2,}/g, "$1");
    return SLANG_MAP[compacted] || SLANG_MAP[leetDecoded] || compacted;
  });

  return tokens.filter(Boolean).join(" ");
}

export function buildNormalizedFingerprint(claimTitle: string, claimText: string): string {
  const combined = canonicalizeText(claimTitle + " " + claimText);
  return crypto.createHash("sha256").update(combined).digest("hex");
}

export function normalizeUrlForMatching(rawUrl: string | null | undefined): string {
  if (!rawUrl) return "";
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const path = parsed.pathname.replace(/\/+$/, "");
    return host + path;
  } catch {
    return "";
  }
}

export function tokenizeCanonical(canonical: string): Set<string> {
  const stopWords = new Set([
    "yang",
    "dan",
    "di",
    "ke",
    "dari",
    "untuk",
    "pada",
    "dengan",
    "ini",
    "itu",
    "adalah",
    "akan",
    "atau",
    "juga",
    "oleh",
    "telah",
    "sudah",
    "tidak",
    "bukan"
  ]);
  const tokens = canonical
    .split(" ")
    .filter((w) => w.length >= 3 && !stopWords.has(w));
  return new Set(tokens);
}

export function computeTextSimilarity(textA: string, textB: string): number {
  const setA = tokenizeCanonical(canonicalizeText(textA));
  const setB = tokenizeCanonical(canonicalizeText(textB));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);

  for (let j = 0; j <= n; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) {
      prev[j] = curr[j];
    }
  }
  return prev[n];
}

function getRootDomain(hostname: string): string {
  const clean = hostname.toLowerCase().replace(/^www\./, "");
  const parts = clean.split(".");
  if (parts.length <= 2) return clean;
  const lastTwo = parts.slice(-2).join(".");
  if (
    lastTwo === "go.id" ||
    lastTwo === "co.id" ||
    lastTwo === "or.id" ||
    lastTwo === "ac.id" ||
    lastTwo === "sch.id"
  ) {
    return parts.slice(-3).join(".");
  }
  return lastTwo;
}

function getDomainBrandStem(domain: string): string {
  const root = getRootDomain(domain);
  const firstPart = root.split(".")[0] || root;
  return firstPart.replace(/[^a-z0-9]/g, "");
}

function normalizeHandle(raw: string): string {
  return raw.toLowerCase().replace(/^@/, "").replace(/\s+/g, "").trim();
}

export interface AnalysisResult {
  canonicalText: string;
  normalizedFingerprint: string;
  riskScore: number;
  triggers: DetectedTrigger[];
  hasShortener: boolean;
  hasTyposquatting: boolean;
  hasImpostorAccount: boolean;
}

export function analyzeSubmission(params: {
  platform: string;
  sourceAccount: string;
  sourceUrl: string;
  claimTitle: string;
  claimText: string;
  patterns: HeuristicPatternRecord[];
  officialAccounts: OfficialAccountRecord[];
}): AnalysisResult {
  const rawCombined = (params.claimTitle + " " + params.claimText).trim();
  const canonicalText = canonicalizeText(rawCombined);
  const normalizedFingerprint = buildNormalizedFingerprint(
    params.claimTitle,
    params.claimText
  );

  const triggers: DetectedTrigger[] = [];
  let totalScore = 0;
  let hasShortener = false;
  let hasTyposquatting = false;
  let hasImpostorAccount = false;

  const activePatterns = params.patterns.filter((p) => p.is_active);
  const triggerPatterns = activePatterns.filter(
    (p) => p.category_type === "KATA_PEMICU"
  );
  const shortenerDomains = new Set<string>([
    ...DEFAULT_SHORTENERS,
    ...activePatterns
      .filter((p) => p.category_type === "URL_SHORTENER")
      .map((p) => p.keyword_or_pattern.toLowerCase().trim())
  ]);
  const officialDomains = Array.from(
    new Set<string>([
      ...DEFAULT_OFFICIAL_DOMAINS,
      ...activePatterns
        .filter((p) => p.category_type === "DOMAIN_RESMI")
        .map((p) => p.keyword_or_pattern.toLowerCase().trim())
    ])
  );

  // 1. Heuristic Trigger Keywords
  for (const pattern of triggerPatterns) {
    const normalizedPattern = canonicalizeText(pattern.keyword_or_pattern);
    if (!normalizedPattern) continue;
    if (canonicalText.includes(normalizedPattern)) {
      totalScore += pattern.weight_score;
      triggers.push({
        type: "KATA_PEMICU",
        label: "Pola narasi pemicu: " + pattern.keyword_or_pattern,
        detail:
          "Teks yang dinormalisasi mengandung frasa urgensi, sensasional, atau pola pesan berantai.",
        weight: pattern.weight_score
      });
    }
  }

  // 2. Excessive uppercase ratio
  const letters = rawCombined.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 25) {
    const upperCount = rawCombined.replace(/[^A-Z]/g, "").length;
    const upperRatio = upperCount / letters.length;
    if (upperRatio >= 0.45) {
      totalScore += 12;
      triggers.push({
        type: "HURUF_KAPITAL",
        label: "Dominasi huruf kapital (" + Math.round(upperRatio * 100) + "%)",
        detail:
          "Penggunaan huruf kapital berlebih sering dipakai untuk memicu kepanikan pembaca.",
        weight: 12
      });
    }
  }

  // 3. No verifiable URL or named official source
  const hasExternalLinkInText = /https?:\/\/[^\s]+/i.test(rawCombined);
  if (!params.sourceUrl && !hasExternalLinkInText && rawCombined.length > 60) {
    const mentionsOfficialSource =
      /(kemenkes|komdigi|bmkg|bpom|bank indonesia|bps|polri|kpu|kompas|tempo|antara|detik|cnn indonesia)/i.test(
        canonicalText
      );
    if (!mentionsOfficialSource) {
      totalScore += 10;
      triggers.push({
        type: "TANPA_SUMBER",
        label: "Klaim tanpa tautan atau rujukan primer",
        detail:
          "Narasi tidak menyertakan tautan dokumen resmi maupun sumber berita yang dapat diverifikasi.",
        weight: 10
      });
    }
  }

  // 4. URL Shortener & Typosquatting Check (inspect both sourceUrl and URLs embedded in claim text)
  const urlsToInspect = new Set<string>();
  if (params.sourceUrl) urlsToInspect.add(params.sourceUrl.trim());
  const embeddedMatches = rawCombined.match(/https?:\/\/[^\s<>"']+/gi) || [];
  for (const m of embeddedMatches) {
    urlsToInspect.add(m.replace(/[.,);!?]+$/, ""));
  }

  for (const candidateUrl of urlsToInspect) {
    let hostname = "";
    try {
      hostname = new URL(candidateUrl).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      continue;
    }
    if (!hostname) continue;

    const rootDomain = getRootDomain(hostname);

    // 4a. Shortener Check
    if (shortenerDomains.has(hostname) || shortenerDomains.has(rootDomain)) {
      if (!hasShortener) {
        hasShortener = true;
        const shortenerRow = activePatterns.find(
          (p) =>
            p.category_type === "URL_SHORTENER" &&
            (p.keyword_or_pattern.toLowerCase() === hostname ||
              p.keyword_or_pattern.toLowerCase() === rootDomain)
        );
        const weight = shortenerRow?.weight_score ?? 20;
        totalScore += weight;
        triggers.push({
          type: "URL_SHORTENER",
          label: "Tautan pemendek URL terdeteksi (" + hostname + ")",
          detail:
            "Tautan tujuan asli disembunyikan di balik pemendek URL. Hindari memasukkan data pribadi sebelum memeriksa alamat tujuan.",
          weight
        });
      }
      continue;
    }

    // 4b. Typosquatting & Subdomain/TLD Spoofing Check
    const isExactOfficial = officialDomains.some(
      (official) => hostname === official || hostname.endsWith("." + official)
    );
    if (!isExactOfficial) {
      const candidateStem = getDomainBrandStem(hostname);
      for (const official of officialDomains) {
        const officialStem = getDomainBrandStem(official);
        const fullDist = levenshteinDistance(rootDomain, official);
        const stemDist = levenshteinDistance(candidateStem, officialStem);
        const hyphenatedSpoof =
          hostname.includes(official.replace(/\./g, "-")) ||
          hostname.includes(official + ".");
        const tldSpoof =
          candidateStem === officialStem &&
          rootDomain !== official &&
          officialStem.length >= 4;
        const nearTyposquat =
          (fullDist > 0 && fullDist <= 2) ||
          (officialStem.length >= 5 && stemDist > 0 && stemDist <= 1);

        if (hyphenatedSpoof || tldSpoof || nearTyposquat) {
          if (!hasTyposquatting) {
            hasTyposquatting = true;
            const domainRow = activePatterns.find(
              (p) =>
                p.category_type === "DOMAIN_RESMI" &&
                p.keyword_or_pattern.toLowerCase() === official
            );
            const weight = domainRow?.weight_score ?? 35;
            totalScore += weight;
            triggers.push({
              type: "TYPOSQUATTING",
              label: "Indikasi domain tiruan: " + hostname,
              detail:
                "Alamat domain ini menyerupai domain resmi " +
                official +
                " namun bukan domain aslinya (pola typosquatting atau spoofing subdomain/ekstensi).",
              weight,
              officialReferenceUrl: "https://" + official
            });
          }
          break;
        }
      }
    }
  }

  // 5. Impostor Account Check against official_accounts
  if (params.sourceAccount && params.sourceAccount.trim().length >= 2) {
    const inputAccountRaw = params.sourceAccount.trim();
    const inputAccountLower = inputAccountRaw.toLowerCase();
    const inputHandleNorm = normalizeHandle(inputAccountRaw);
    const verifiedOfficials = params.officialAccounts.filter((a) => a.is_verified);

    // Check if it's an exact match on both handle and platform
    const isExactOfficialAccount = verifiedOfficials.some(
      (acc) =>
        normalizeHandle(acc.official_handle) === inputHandleNorm &&
        acc.platform.toLowerCase() === params.platform.toLowerCase()
    );

    if (!isExactOfficialAccount) {
      for (const acc of verifiedOfficials) {
        const officialHandleNorm = normalizeHandle(acc.official_handle);
        const entityLower = acc.entity_name.toLowerCase();
        const entityWords = entityLower
          .split(/\s+/)
          .filter((w) => w.length >= 4 && w !== "kementerian" && w !== "badan");

        const handleDist = levenshteinDistance(inputHandleNorm, officialHandleNorm);
        const handleContainsOfficial =
          officialHandleNorm.length >= 5 &&
          (inputHandleNorm.includes(officialHandleNorm) ||
            officialHandleNorm.includes(inputHandleNorm)) &&
          inputHandleNorm !== officialHandleNorm;
        const entityNameMentioned =
          entityWords.some((w) => inputAccountLower.includes(w)) ||
          inputAccountLower.includes(entityLower);
        const sameHandleWrongPlatform =
          inputHandleNorm === officialHandleNorm &&
          acc.platform.toLowerCase() !== params.platform.toLowerCase();

        const looksImpostor =
          (officialHandleNorm.length >= 5 && handleDist > 0 && handleDist <= 2) ||
          handleContainsOfficial ||
          (entityNameMentioned && inputHandleNorm !== officialHandleNorm) ||
          sameHandleWrongPlatform;

        if (looksImpostor) {
          hasImpostorAccount = true;
          totalScore += 28;
          triggers.push({
            type: "AKUN_TIRUAN",
            label: "Indikasi akun tiruan: " + inputAccountRaw,
            detail:
              "Nama atau handle akun menyerupai " +
              acc.entity_name +
              ", tetapi handle atau platform tidak cocok dengan direktori resmi (" +
              acc.official_handle +
              " di " +
              acc.platform +
              "). Penilaian ini bersifat indikatif dan tidak memvonis pemilik akun.",
            weight: 28,
            officialReferenceUrl: acc.official_url,
            officialHandle: acc.official_handle
          });
          break;
        }
      }
    }
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(totalScore)));

  return {
    canonicalText,
    normalizedFingerprint,
    riskScore: clampedScore,
    triggers,
    hasShortener,
    hasTyposquatting,
    hasImpostorAccount
  };
}

export interface DuplicateCluster {
  clusterKey: string;
  primary: RepositoryRecord;
  duplicates: RepositoryRecord[];
  totalReportsInCluster: number;
  totalChecks24h: number;
}

export function clusterQueueDuplicates(items: RepositoryRecord[]): DuplicateCluster[] {
  const assigned = new Set<number>();
  const clusters: DuplicateCluster[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const base = items[i];
    if (assigned.has(base.id)) continue;
    assigned.add(base.id);

    const duplicates: RepositoryRecord[] = [];
    for (let j = i + 1; j < items.length; j += 1) {
      const candidate = items[j];
      if (assigned.has(candidate.id)) continue;

      const sameFingerprint =
        base.normalized_fingerprint === candidate.normalized_fingerprint;
      const highSimilarity =
        computeTextSimilarity(
          base.claim_title + " " + base.claim_text,
          candidate.claim_title + " " + candidate.claim_text
        ) >= 0.62;

      if (sameFingerprint || highSimilarity) {
        assigned.add(candidate.id);
        duplicates.push(candidate);
      }
    }

    const totalChecks24h =
      (base.checks_24h || 0) +
      duplicates.reduce((sum, d) => sum + (d.checks_24h || 0), 0);

    clusters.push({
      clusterKey: base.normalized_fingerprint.slice(0, 12) + "-" + base.id,
      primary: base,
      duplicates,
      totalReportsInCluster: 1 + duplicates.length,
      totalChecks24h
    });
  }

  return clusters;
}

export function generateNextReportCode(
  existingCodesToday: string[],
  date: Date = new Date()
): string {
  const stamp = getJakartaDateStamp(date);
  const prefix = "VLD-" + stamp + "-";
  let maxSeq = 0;

  for (const code of existingCodesToday) {
    if (code.startsWith(prefix)) {
      const suffix = code.slice(prefix.length);
      const parsed = Number.parseInt(suffix, 10);
      if (!Number.isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(4, "0");
  return prefix + nextSeq;
}

