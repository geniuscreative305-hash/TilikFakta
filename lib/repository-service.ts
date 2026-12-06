import {
  getFallbackStore,
  isDatabaseConfigured,
  mapRepositoryRow,
  queryRows
} from "./db";
import {
  RepositoryRecord,
  formatJakartaDateTime
} from "./types";
import { reportCodeSchema } from "./validation";

export interface PublicTransparencyStats {
  total_verified_claims: number;
  total_official_accounts: number;
  total_handled_replies: number;
  last_updated_iso: string;
  last_updated_wib: string;
  fallback_mode: boolean;
}

export async function getPublicTransparencyStats(): Promise<PublicTransparencyStats> {
  if (!isDatabaseConfigured()) {
    const store = getFallbackStore();
    const published = store.repositories.filter((r) => r.is_published);
    const verifiedAccounts = store.officialAccounts.filter((a) => a.is_verified);
    const handledReplies = store.rightOfReplies.filter(
      (r) =>
        r.review_status === "DITERIMA_DAN_DIKOREKSI" ||
        r.review_status === "DITOLAK"
    );
    const latestIso =
      published
        .map((r) => r.updated_at)
        .sort()
        .reverse()[0] || new Date().toISOString();

    return {
      total_verified_claims: published.length,
      total_official_accounts: verifiedAccounts.length,
      total_handled_replies: handledReplies.length,
      last_updated_iso: latestIso,
      last_updated_wib: formatJakartaDateTime(latestIso),
      fallback_mode: true
    };
  }

  const [repoStats, accountStats, replyStats] = await Promise.all([
    queryRows<{ total: number; last_updated: string | null }>(
      "SELECT COUNT(*)::int AS total, MAX(updated_at) AS last_updated FROM verified_repository WHERE is_published = TRUE",
      []
    ),
    queryRows<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM official_accounts WHERE is_verified = TRUE",
      []
    ),
    queryRows<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM right_of_reply WHERE review_status IN ($1, $2)",
      ["DITERIMA_DAN_DIKOREKSI", "DITOLAK"]
    )
  ]);

  const lastIso = repoStats[0]?.last_updated
    ? new Date(repoStats[0].last_updated).toISOString()
    : new Date().toISOString();

  return {
    total_verified_claims: Number(repoStats[0]?.total ?? 0),
    total_official_accounts: Number(accountStats[0]?.total ?? 0),
    total_handled_replies: Number(replyStats[0]?.total ?? 0),
    last_updated_iso: lastIso,
    last_updated_wib: formatJakartaDateTime(lastIso),
    fallback_mode: false
  };
}

export async function getPublishedReportByCode(
  rawCode: string
): Promise<RepositoryRecord | null> {
  const parsed = reportCodeSchema.safeParse(rawCode);
  if (!parsed.success) return null;
  const code = parsed.data;

  if (!isDatabaseConfigured()) {
    const store = getFallbackStore();
    return (
      store.repositories.find((r) => r.report_code === code && r.is_published) ||
      null
    );
  }

  const rows = await queryRows<Record<string, unknown>>(
    "SELECT * FROM verified_repository WHERE report_code = $1 AND is_published = TRUE LIMIT 1",
    [code]
  );
  if (!rows[0]) return null;
  return mapRepositoryRow(rows[0]);
}

export async function getLatestPublishedReports(
  limit: number = 20
): Promise<RepositoryRecord[]> {
  const safeLimit = Math.max(1, Math.min(50, limit));

  if (!isDatabaseConfigured()) {
    const store = getFallbackStore();
    return store.repositories
      .filter((r) => r.is_published)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .slice(0, safeLimit);
  }

  const rows = await queryRows<Record<string, unknown>>(
    "SELECT * FROM verified_repository WHERE is_published = TRUE ORDER BY updated_at DESC LIMIT $1",
    [safeLimit]
  );
  return rows.map(mapRepositoryRow);
}

export function getPublicSiteUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, "");
  }
  return "https://tilikfakta.id";
}

