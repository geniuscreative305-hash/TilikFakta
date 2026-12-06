import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  getFallbackStore,
  isDatabaseConfigured,
  mapRepositoryRow,
  queryRows,
  recordAuditLog,
  runTransaction
} from "@/lib/db";
import { adminMergeSchema, sanitizePlainText } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, true);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = adminMergeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Data penggabungan antrean tidak valid."
        },
        { status: 400 }
      );
    }

    const {
      primary_id: primaryId,
      publish_now: publishNow,
      category_status: categoryStatus,
      evidence_links: evidenceLinks
    } = parsed.data;
    const duplicateIds = Array.from(
      new Set(parsed.data.duplicate_ids.filter((id) => id !== primaryId))
    );
    if (duplicateIds.length === 0) {
      return NextResponse.json(
        { error: "Daftar duplikat tidak boleh sama dengan laporan induk." },
        { status: 400 }
      );
    }

    const cleanTitle = sanitizePlainText(parsed.data.claim_title);
    const cleanSummary = sanitizePlainText(parsed.data.verification_summary);

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const primary = store.repositories.find((r) => r.id === primaryId);
      if (!primary) {
        return NextResponse.json(
          { error: "Laporan induk tidak ditemukan." },
          { status: 404 }
        );
      }

      let addedChecks = 0;
      const mergedCodes: string[] = [];
      for (const dupId of duplicateIds) {
        const dup = store.repositories.find((r) => r.id === dupId);
        if (dup) {
          addedChecks += dup.check_count;
          mergedCodes.push(dup.report_code);
        }
      }

      // Move all user_checks from duplicateIds -> primaryId
      for (const chk of store.userChecks) {
        if (chk.repository_id !== null && duplicateIds.includes(chk.repository_id)) {
          chk.repository_id = primaryId;
        }
      }

      primary.claim_title = cleanTitle;
      primary.category_status = categoryStatus;
      primary.verification_summary = cleanSummary;
      primary.evidence_links = evidenceLinks;
      primary.check_count += addedChecks;
      if (publishNow) primary.is_published = true;
      primary.updated_at = new Date().toISOString();

      store.repositories = store.repositories.filter(
        (r) => !duplicateIds.includes(r.id)
      );

      await recordAuditLog({
        actionType: "MERGE_AND_PUBLISH",
        targetEntity: "verified_repository",
        targetId: primary.report_code,
        actionDetail:
          "Menggabungkan " +
          mergedCodes.length +
          " duplikat (" +
          mergedCodes.join(", ") +
          ") ke " +
          primary.report_code +
          " dengan status " +
          categoryStatus +
          " oleh " +
          auth.session.sub +
          ".",
        ipHash: auth.ipHash
      });

      return NextResponse.json({
        ok: true,
        primary,
        merged_count: mergedCodes.length
      });
    }

    // Fetch primary and duplicates to calculate summed check_count
    const primaryRows = await queryRows<Record<string, unknown>>(
      "SELECT * FROM verified_repository WHERE id = $1 LIMIT 1",
      [primaryId]
    );
    if (!primaryRows[0]) {
      return NextResponse.json(
        { error: "Laporan induk tidak ditemukan." },
        { status: 404 }
      );
    }

    const dupRows = await queryRows<{
      id: number;
      report_code: string;
      check_count: number;
    }>(
      "SELECT id, report_code, check_count FROM verified_repository WHERE id = ANY($1::int[])",
      [duplicateIds]
    );

    const addedChecks = dupRows.reduce(
      (sum, row) => sum + Number(row.check_count || 0),
      0
    );
    const mergedCodes = dupRows.map((r) => r.report_code);

    // Execute entire merge atomically in a single PostgreSQL transaction
    const txResults = await runTransaction([
      {
        text: "UPDATE user_checks SET repository_id = $1 WHERE repository_id = ANY($2::int[])",
        params: [primaryId, duplicateIds]
      },
      {
        text: "UPDATE verified_repository SET claim_title = $1, category_status = $2, verification_summary = $3, evidence_links = $4, check_count = check_count + $5, is_published = $6, updated_at = NOW() WHERE id = $7 RETURNING *",
        params: [
          cleanTitle,
          categoryStatus,
          cleanSummary,
          JSON.stringify(evidenceLinks),
          addedChecks,
          publishNow,
          primaryId
        ]
      },
      {
        text: "DELETE FROM verified_repository WHERE id = ANY($1::int[])",
        params: [duplicateIds]
      }
    ]);

    const updatedPrimaryRow = (txResults[1] as Record<string, unknown>[])[0];
    const updatedPrimary = mapRepositoryRow(updatedPrimaryRow);

    await recordAuditLog({
      actionType: "MERGE_AND_PUBLISH",
      targetEntity: "verified_repository",
      targetId: updatedPrimary.report_code,
      actionDetail:
        "Menggabungkan " +
        mergedCodes.length +
        " duplikat (" +
        mergedCodes.join(", ") +
        ") ke " +
        updatedPrimary.report_code +
        " dengan status " +
        categoryStatus +
        " oleh " +
        auth.session.sub +
        ".",
      ipHash: auth.ipHash
    });

    return NextResponse.json({
      ok: true,
      primary: updatedPrimary,
      merged_count: mergedCodes.length
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal menggabungkan klaster antrean duplikat." },
      { status: 500 }
    );
  }
}

