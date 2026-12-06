import { neon, NeonQueryFunction } from "@neondatabase/serverless";
import { generateNextReportCode } from "./analyzer";
import { createInitialFallbackStore, FallbackStore } from "./fallback-data";
import {
  CategoryStatus,
  DetectedTrigger,
  RepositoryRecord,
  getJakartaDateStamp,
  safeParseJsonArray
} from "./types";

let cachedSql: NeonQueryFunction<false, false> | null = null;

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim() || "";
  if (!url.startsWith("postgres://") && !url.startsWith("postgresql://")) {
    return false;
  }
  const lower = url.toLowerCase();
  if (lower.includes("ep-example") || lower.includes("user:password@")) {
    return false;
  }
  return true;
}

export function getSqlClient(): NeonQueryFunction<false, false> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL tidak dikonfigurasi.");
  }
  if (!cachedSql) {
    cachedSql = neon(url);
  }
  return cachedSql;
}

export async function queryRows<T extends Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const sql = getSqlClient();
  const rows = await sql(text, params);
  return rows as T[];
}

export async function runTransaction(
  queries: Array<{ text: string; params?: unknown[] }>
): Promise<unknown[][]> {
  const sql = getSqlClient();
  const results = await sql.transaction((txn) =>
    queries.map((q) => txn(q.text, q.params ?? []))
  );
  return results as unknown[][];
}

const globalForFallback = globalThis as unknown as {
  __tilikfaktaFallbackStore?: FallbackStore;
};

export function getFallbackStore(): FallbackStore {
  if (!globalForFallback.__tilikfaktaFallbackStore) {
    globalForFallback.__tilikfaktaFallbackStore = createInitialFallbackStore();
  }
  return globalForFallback.__tilikfaktaFallbackStore;
}

export function mapRepositoryRow(row: Record<string, unknown>): RepositoryRecord {
  return {
    id: Number(row.id),
    report_code: String(row.report_code || ""),
    platform: String(row.platform || "Lainnya"),
    source_account: row.source_account ? String(row.source_account) : null,
    source_url: row.source_url ? String(row.source_url) : null,
    claim_title: String(row.claim_title || ""),
    claim_text: String(row.claim_text || ""),
    normalized_fingerprint: String(row.normalized_fingerprint || ""),
    category_status: (row.category_status as CategoryStatus) || "BELUM_TERVERIFIKASI",
    risk_score: Number(row.risk_score ?? 0),
    detected_triggers: safeParseJsonArray<DetectedTrigger>(
      row.detected_triggers as string | DetectedTrigger[] | null
    ),
    verification_summary: row.verification_summary
      ? String(row.verification_summary)
      : null,
    evidence_links: safeParseJsonArray<string>(
      row.evidence_links as string | string[] | null
    ),
    check_count: Number(row.check_count ?? 1),
    is_published: Boolean(row.is_published),
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at || new Date().toISOString()),
    updated_at:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at || new Date().toISOString()),
    checks_24h:
      row.checks_24h !== undefined ? Number(row.checks_24h) : undefined,
    is_trending:
      row.is_trending !== undefined ? Boolean(row.is_trending) : undefined
  };
}

export async function getNextDailyReportCode(): Promise<string> {
  const stamp = getJakartaDateStamp(new Date());
  const prefixLike = "VLD-" + stamp + "-%";

  if (!isDatabaseConfigured()) {
    const store = getFallbackStore();
    const todayCodes = store.repositories
      .map((r) => r.report_code)
      .filter((c) => c.startsWith("VLD-" + stamp + "-"));
    return generateNextReportCode(todayCodes, new Date());
  }

  const rows = await queryRows<{ report_code: string }>(
    "SELECT report_code FROM verified_repository WHERE report_code LIKE $1",
    [prefixLike]
  );
  return generateNextReportCode(
    rows.map((r) => r.report_code),
    new Date()
  );
}

export async function recordAuditLog(params: {
  actionType: string;
  targetEntity: string;
  targetId: string;
  actionDetail: string;
  ipHash: string;
}): Promise<void> {
  if (!isDatabaseConfigured()) {
    const store = getFallbackStore();
    store.auditLogs.unshift({
      id: store.nextIds.audit++,
      action_type: params.actionType,
      target_entity: params.targetEntity,
      target_id: params.targetId,
      action_detail: params.actionDetail,
      ip_hash: params.ipHash,
      created_at: new Date().toISOString()
    });
    return;
  }

  await queryRows(
    "INSERT INTO admin_audit_logs (action_type, target_entity, target_id, action_detail, ip_hash) VALUES ($1, $2, $3, $4, $5)",
    [
      params.actionType,
      params.targetEntity,
      params.targetId,
      params.actionDetail,
      params.ipHash
    ]
  );
}

