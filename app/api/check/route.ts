import { NextRequest, NextResponse } from "next/server";
import {
  analyzeSubmission,
  computeTextSimilarity,
  normalizeUrlForMatching
} from "@/lib/analyzer";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import {
  getFallbackStore,
  getNextDailyReportCode,
  isDatabaseConfigured,
  mapRepositoryRow,
  queryRows
} from "@/lib/db";
import {
  DetectedTrigger,
  HeuristicPatternRecord,
  OfficialAccountRecord,
  RepositoryRecord
} from "@/lib/types";
import { checkClaimSchema, sanitizePlainText } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit({
      key: "public-check:" + ip,
      maxRequests: 25,
      windowMs: 60 * 1000,
      blockDurationMs: 2 * 60 * 1000
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Terlalu banyak permintaan pemeriksaan dalam satu menit. Silakan tunggu " +
            rate.retryAfterSeconds +
            " detik."
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) }
        }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = checkClaimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Data masukan tidak valid.",
          issues: parsed.error.issues.map((i) => ({
            field: i.path.join("."),
            message: i.message
          }))
        },
        { status: 400 }
      );
    }

    const platform = parsed.data.platform;
    const sourceAccount = sanitizePlainText(parsed.data.source_account || "");
    const sourceUrl = sanitizePlainText(parsed.data.source_url || "");
    const claimTitle = sanitizePlainText(parsed.data.claim_title);
    const claimText = sanitizePlainText(parsed.data.claim_text);
    const normalizedSubmittedUrl = normalizeUrlForMatching(sourceUrl);

    let patterns: HeuristicPatternRecord[] = [];
    let officialAccounts: OfficialAccountRecord[] = [];
    let existingRepos: RepositoryRecord[] = [];

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      patterns = store.patterns;
      officialAccounts = store.officialAccounts;
      existingRepos = store.repositories;
    } else {
      const [patternRows, accountRows] = await Promise.all([
        queryRows<Record<string, unknown>>(
          "SELECT id, keyword_or_pattern, category_type, weight_score, is_active, created_at FROM heuristic_patterns WHERE is_active = TRUE",
          []
        ),
        queryRows<Record<string, unknown>>(
          "SELECT id, entity_name, entity_category, platform, official_handle, official_url, description, is_verified, created_at FROM official_accounts WHERE is_verified = TRUE",
          []
        )
      ]);
      patterns = patternRows.map((r) => ({
        id: Number(r.id),
        keyword_or_pattern: String(r.keyword_or_pattern),
        category_type: r.category_type as HeuristicPatternRecord["category_type"],
        weight_score: Number(r.weight_score),
        is_active: Boolean(r.is_active),
        created_at: String(r.created_at)
      }));
      officialAccounts = accountRows.map((r) => ({
        id: Number(r.id),
        entity_name: String(r.entity_name),
        entity_category: String(r.entity_category),
        platform: String(r.platform),
        official_handle: String(r.official_handle),
        official_url: String(r.official_url),
        description: r.description ? String(r.description) : null,
        is_verified: Boolean(r.is_verified),
        created_at: String(r.created_at)
      }));
    }

    const analysis = analyzeSubmission({
      platform,
      sourceAccount,
      sourceUrl,
      claimTitle,
      claimText,
      patterns,
      officialAccounts
    });

    // Load candidate repository matches from DB if configured
    if (isDatabaseConfigured()) {
      const candidateRows = await queryRows<Record<string, unknown>>(
        "SELECT * FROM verified_repository WHERE normalized_fingerprint = $1 OR ($2 <> '' AND source_url IS NOT NULL AND LOWER(source_url) LIKE $3) ORDER BY is_published DESC, updated_at DESC LIMIT 25",
        [
          analysis.normalizedFingerprint,
          normalizedSubmittedUrl,
          normalizedSubmittedUrl ? "%" + normalizedSubmittedUrl + "%" : ""
        ]
      );
      existingRepos = candidateRows.map(mapRepositoryRow);

      // Also check recent published repositories for near-identical text fingerprint fallback
      if (existingRepos.length === 0) {
        const recentPublished = await queryRows<Record<string, unknown>>(
          "SELECT * FROM verified_repository WHERE is_published = TRUE ORDER BY updated_at DESC LIMIT 40",
          []
        );
        existingRepos = recentPublished.map(mapRepositoryRow);
      }
    }

    const publishedRepos = existingRepos.filter((r) => r.is_published);
    const queuedRepos = existingRepos.filter((r) => !r.is_published);

    // 1. Anti-False Positive Exact / Near-Exact Match on Published Repository
    const exactPublishedMatch =
      publishedRepos.find(
        (r) => r.normalized_fingerprint === analysis.normalizedFingerprint
      ) ||
      publishedRepos.find((r) => {
        const sim = computeTextSimilarity(
          r.claim_title + " " + r.claim_text,
          claimTitle + " " + claimText
        );
        return sim >= 0.72;
      });

    if (exactPublishedMatch) {
      if (!isDatabaseConfigured()) {
        const store = getFallbackStore();
        const target = store.repositories.find(
          (r) => r.id === exactPublishedMatch.id
        );
        if (target) {
          target.check_count += 1;
        }
        store.userChecks.unshift({
          id: store.nextIds.check++,
          repository_id: exactPublishedMatch.id,
          submitted_text: claimText,
          submitted_url: sourceUrl || null,
          submitted_account: sourceAccount || null,
          platform,
          initial_risk_score: exactPublishedMatch.risk_score,
          checked_at: new Date().toISOString()
        });
      } else {
        await queryRows(
          "UPDATE verified_repository SET check_count = check_count + 1 WHERE id = $1",
          [exactPublishedMatch.id]
        );
        await queryRows(
          "INSERT INTO user_checks (repository_id, submitted_text, submitted_url, submitted_account, platform, initial_risk_score) VALUES ($1, $2, $3, $4, $5, $6)",
          [
            exactPublishedMatch.id,
            claimText,
            sourceUrl || null,
            sourceAccount || null,
            platform,
            exactPublishedMatch.risk_score
          ]
        );
      }

      return NextResponse.json({
        match_type: "REPOSITORY_VERIFIED_MATCH",
        message:
          "Klaim ini sudah tercatat di repository terverifikasi TilikFakta. Status final dan bukti rujukan ditampilkan langsung dari arsip resmi.",
        repository: {
          ...exactPublishedMatch,
          check_count: exactPublishedMatch.check_count + 1
        },
        analysis: {
          normalized_fingerprint: analysis.normalizedFingerprint,
          risk_score: exactPublishedMatch.risk_score,
          triggers:
            exactPublishedMatch.detected_triggers.length > 0
              ? exactPublishedMatch.detected_triggers
              : analysis.triggers
        }
      });
    }

    // 2. False Context Detection: Same URL exists in published repository, but narrative differs
    const sameUrlPublished = normalizedSubmittedUrl
      ? publishedRepos.find(
          (r) => normalizeUrlForMatching(r.source_url) === normalizedSubmittedUrl
        )
      : undefined;

    if (sameUrlPublished) {
      const sim = computeTextSimilarity(
        sameUrlPublished.claim_title + " " + sameUrlPublished.claim_text,
        claimTitle + " " + claimText
      );
      if (sim < 0.45) {
        const contextTrigger: DetectedTrigger = {
          type: "KONTEKS_BERBEDA",
          label: "Indikasi KONTEKS_KELIRU terhadap arsip " + sameUrlPublished.report_code,
          detail:
            "Tautan serupa pernah diverifikasi untuk narasi berbeda (" +
            sameUrlPublished.claim_title +
            "). Perubahan konteks narasi terdeteksi dan dikirim ke antrean moderasi.",
          weight: 30,
          officialReferenceUrl: "/laporan/" + sameUrlPublished.report_code
        };
        const combinedTriggers = [contextTrigger, ...analysis.triggers];
        const adjustedScore = Math.min(100, Math.max(analysis.riskScore, 65));

        const reportCode = await getNextDailyReportCode();
        let queuedRecord: RepositoryRecord;

        if (!isDatabaseConfigured()) {
          const store = getFallbackStore();
          const nowIso = new Date().toISOString();
          queuedRecord = {
            id: store.nextIds.repo++,
            report_code: reportCode,
            platform,
            source_account: sourceAccount || null,
            source_url: sourceUrl || null,
            claim_title: claimTitle,
            claim_text: claimText,
            normalized_fingerprint: analysis.normalizedFingerprint,
            category_status: "KONTEKS_KELIRU",
            risk_score: adjustedScore,
            detected_triggers: combinedTriggers,
            verification_summary: null,
            evidence_links: [],
            check_count: 1,
            is_published: false,
            created_at: nowIso,
            updated_at: nowIso
          };
          store.repositories.unshift(queuedRecord);
          store.userChecks.unshift({
            id: store.nextIds.check++,
            repository_id: queuedRecord.id,
            submitted_text: claimText,
            submitted_url: sourceUrl || null,
            submitted_account: sourceAccount || null,
            platform,
            initial_risk_score: adjustedScore,
            checked_at: nowIso
          });
        } else {
          const inserted = await queryRows<Record<string, unknown>>(
            "INSERT INTO verified_repository (report_code, platform, source_account, source_url, claim_title, claim_text, normalized_fingerprint, category_status, risk_score, detected_triggers, verification_summary, evidence_links, check_count, is_published) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 1, FALSE) RETURNING *",
            [
              reportCode,
              platform,
              sourceAccount || null,
              sourceUrl || null,
              claimTitle,
              claimText,
              analysis.normalizedFingerprint,
              "KONTEKS_KELIRU",
              adjustedScore,
              JSON.stringify(combinedTriggers),
              null,
              JSON.stringify([])
            ]
          );
          queuedRecord = mapRepositoryRow(inserted[0]);
          await queryRows(
            "INSERT INTO user_checks (repository_id, submitted_text, submitted_url, submitted_account, platform, initial_risk_score) VALUES ($1, $2, $3, $4, $5, $6)",
            [
              queuedRecord.id,
              claimText,
              sourceUrl || null,
              sourceAccount || null,
              platform,
              adjustedScore
            ]
          );
        }

        return NextResponse.json({
          match_type: "FALSE_CONTEXT_INDICATION",
          message:
            "Tautan serupa ditemukan pada arsip terverifikasi dengan konteks narasi berbeda. Sistem menandai indikasi awal KONTEKS_KELIRU dan meneruskannya ke antrean verifikator.",
          related_verified_report: sameUrlPublished,
          queued_report: queuedRecord,
          analysis: {
            normalized_fingerprint: analysis.normalizedFingerprint,
            risk_score: adjustedScore,
            triggers: combinedTriggers
          }
        });
      }
    }

    // 3. Existing unpublished queue item with exact fingerprint -> increment check_count
    const existingQueueMatch = queuedRepos.find(
      (r) => r.normalized_fingerprint === analysis.normalizedFingerprint
    );

    if (existingQueueMatch) {
      if (!isDatabaseConfigured()) {
        const store = getFallbackStore();
        const target = store.repositories.find(
          (r) => r.id === existingQueueMatch.id
        );
        if (target) {
          target.check_count += 1;
          target.updated_at = new Date().toISOString();
        }
        store.userChecks.unshift({
          id: store.nextIds.check++,
          repository_id: existingQueueMatch.id,
          submitted_text: claimText,
          submitted_url: sourceUrl || null,
          submitted_account: sourceAccount || null,
          platform,
          initial_risk_score: analysis.riskScore,
          checked_at: new Date().toISOString()
        });
      } else {
        await queryRows(
          "UPDATE verified_repository SET check_count = check_count + 1, updated_at = NOW() WHERE id = $1",
          [existingQueueMatch.id]
        );
        await queryRows(
          "INSERT INTO user_checks (repository_id, submitted_text, submitted_url, submitted_account, platform, initial_risk_score) VALUES ($1, $2, $3, $4, $5, $6)",
          [
            existingQueueMatch.id,
            claimText,
            sourceUrl || null,
            sourceAccount || null,
            platform,
            analysis.riskScore
          ]
        );
      }

      return NextResponse.json({
        match_type: "PRE_SCREENING_QUEUED",
        message:
          "Klaim serupa sudah berada di antrean verifikasi redaksi. Penghitung pengecekan telah diperbarui dan hasil di bawah ini merupakan indikasi awal non-vonis.",
        queued_report: {
          ...existingQueueMatch,
          check_count: existingQueueMatch.check_count + 1
        },
        analysis: {
          normalized_fingerprint: analysis.normalizedFingerprint,
          risk_score: analysis.riskScore,
          triggers: analysis.triggers
        }
      });
    }

    // 4. Brand-new claim -> create unpublished entry in moderation queue
    const reportCode = await getNextDailyReportCode();
    let createdRecord: RepositoryRecord;

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const nowIso = new Date().toISOString();
      createdRecord = {
        id: store.nextIds.repo++,
        report_code: reportCode,
        platform,
        source_account: sourceAccount || null,
        source_url: sourceUrl || null,
        claim_title: claimTitle,
        claim_text: claimText,
        normalized_fingerprint: analysis.normalizedFingerprint,
        category_status: "BELUM_TERVERIFIKASI",
        risk_score: analysis.riskScore,
        detected_triggers: analysis.triggers,
        verification_summary: null,
        evidence_links: [],
        check_count: 1,
        is_published: false,
        created_at: nowIso,
        updated_at: nowIso
      };
      store.repositories.unshift(createdRecord);
      store.userChecks.unshift({
        id: store.nextIds.check++,
        repository_id: createdRecord.id,
        submitted_text: claimText,
        submitted_url: sourceUrl || null,
        submitted_account: sourceAccount || null,
        platform,
        initial_risk_score: analysis.riskScore,
        checked_at: nowIso
      });
    } else {
      const inserted = await queryRows<Record<string, unknown>>(
        "INSERT INTO verified_repository (report_code, platform, source_account, source_url, claim_title, claim_text, normalized_fingerprint, category_status, risk_score, detected_triggers, verification_summary, evidence_links, check_count, is_published) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 1, FALSE) RETURNING *",
        [
          reportCode,
          platform,
          sourceAccount || null,
          sourceUrl || null,
          claimTitle,
          claimText,
          analysis.normalizedFingerprint,
          "BELUM_TERVERIFIKASI",
          analysis.riskScore,
          JSON.stringify(analysis.triggers),
          null,
          JSON.stringify([])
        ]
      );
      createdRecord = mapRepositoryRow(inserted[0]);
      await queryRows(
        "INSERT INTO user_checks (repository_id, submitted_text, submitted_url, submitted_account, platform, initial_risk_score) VALUES ($1, $2, $3, $4, $5, $6)",
        [
          createdRecord.id,
          claimText,
          sourceUrl || null,
          sourceAccount || null,
          platform,
          analysis.riskScore
        ]
      );
    }

    return NextResponse.json({
      match_type: "PRE_SCREENING_QUEUED",
      message:
        "Hasil pre-screening otomatis selesai dan klaim masuk ke antrean verifikasi redaksi. Status final hanya ditetapkan oleh verifikator setelah triangulasi sumber.",
      queued_report: createdRecord,
      analysis: {
        normalized_fingerprint: analysis.normalizedFingerprint,
        risk_score: analysis.riskScore,
        triggers: analysis.triggers
      }
    });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses pemeriksaan klaim." },
      { status: 500 }
    );
  }
}

