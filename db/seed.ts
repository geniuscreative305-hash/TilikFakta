import fs from "fs";
import path from "path";
import { neon } from "@neondatabase/serverless";
import { buildNormalizedFingerprint } from "../lib/analyzer";
import {
  SEED_HEURISTIC_PATTERNS,
  SEED_OFFICIAL_ACCOUNTS,
  SEED_REPOSITORIES
} from "../lib/fallback-data";

function loadLocalEnvFiles(): void {
  const envFiles = [".env.local", ".env"];
  for (const filename of envFiles) {
    const filePath = path.join(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

async function runSafeMigrateAndSeed(): Promise<void> {
  loadLocalEnvFiles();
  const connectionString = process.env.DATABASE_URL?.trim();
  if (
    !connectionString ||
    connectionString.toLowerCase().includes("ep-example") ||
    connectionString.toLowerCase().includes("user:password@")
  ) {
    console.error(
      "DATABASE_URL Neon asli belum diatur. Isi DATABASE_URL di .env.local sebelum menjalankan db:seed."
    );
    process.exit(1);
  }

  const sql = neon(connectionString);
  const schemaPath = path.join(process.cwd(), "db", "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");

  // Split statements cleanly on semicolons (schema contains pure DDL without functions/triggers)
  const statements = schemaSql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !s.startsWith("--"));

  console.log("Menjalankan Safe Migrate (" + statements.length + " pernyataan DDL)...");
  for (const stmt of statements) {
    await sql(stmt, []);
  }
  console.log("Skema database siap (non-destruktif).");

  // 1. Seed heuristic_patterns ONLY when row count is 0
  const patternCountRows = (await sql(
    "SELECT COUNT(*)::int AS total FROM heuristic_patterns",
    []
  )) as Array<{ total: number }>;
  if ((patternCountRows[0]?.total ?? 0) === 0) {
    console.log("Mengisi data awal heuristic_patterns (" + SEED_HEURISTIC_PATTERNS.length + " baris)...");
    for (const item of SEED_HEURISTIC_PATTERNS) {
      await sql(
        "INSERT INTO heuristic_patterns (keyword_or_pattern, category_type, weight_score, is_active) VALUES ($1, $2, $3, TRUE) ON CONFLICT (keyword_or_pattern) DO NOTHING",
        [item.keyword_or_pattern, item.category_type, item.weight_score]
      );
    }
  } else {
    console.log("Tabel heuristic_patterns sudah berisi data; seed dilewati.");
  }

  // 2. Seed official_accounts ONLY when row count is 0
  const accountCountRows = (await sql(
    "SELECT COUNT(*)::int AS total FROM official_accounts",
    []
  )) as Array<{ total: number }>;
  if ((accountCountRows[0]?.total ?? 0) === 0) {
    console.log("Mengisi data awal official_accounts (" + SEED_OFFICIAL_ACCOUNTS.length + " baris)...");
    for (const acc of SEED_OFFICIAL_ACCOUNTS) {
      await sql(
        "INSERT INTO official_accounts (entity_name, entity_category, platform, official_handle, official_url, description, is_verified) VALUES ($1, $2, $3, $4, $5, $6, TRUE)",
        [
          acc.entity_name,
          acc.entity_category,
          acc.platform,
          acc.official_handle,
          acc.official_url,
          acc.description
        ]
      );
    }
  } else {
    console.log("Tabel official_accounts sudah berisi data; seed dilewati.");
  }

  // 3. Seed verified_repository ONLY when row count is 0
  const repoCountRows = (await sql(
    "SELECT COUNT(*)::int AS total FROM verified_repository",
    []
  )) as Array<{ total: number }>;
  if ((repoCountRows[0]?.total ?? 0) === 0) {
    console.log("Mengisi data awal verified_repository (" + SEED_REPOSITORIES.length + " baris)...");
    for (const item of SEED_REPOSITORIES) {
      const fp = buildNormalizedFingerprint(item.claim_title, item.claim_text);
      await sql(
        "INSERT INTO verified_repository (report_code, platform, source_account, source_url, claim_title, claim_text, normalized_fingerprint, category_status, risk_score, detected_triggers, verification_summary, evidence_links, check_count, is_published) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) ON CONFLICT (report_code) DO NOTHING",
        [
          item.report_code,
          item.platform,
          item.source_account || null,
          item.source_url || null,
          item.claim_title,
          item.claim_text,
          fp,
          item.category_status,
          item.risk_score,
          JSON.stringify(item.detected_triggers),
          item.verification_summary,
          JSON.stringify(item.evidence_links),
          item.check_count,
          item.is_published
        ]
      );
    }
  } else {
    console.log("Tabel verified_repository sudah berisi data; seed dilewati.");
  }

  console.log("Safe Migrate dan seed awal TilikFakta selesai.");
}

runSafeMigrateAndSeed().catch((err) => {
  console.error("Gagal menjalankan migrasi/seed:", err instanceof Error ? err.message : err);
  process.exit(1);
});

