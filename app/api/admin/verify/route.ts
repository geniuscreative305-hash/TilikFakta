import { NextRequest, NextResponse } from "next/server";
import { clusterQueueDuplicates } from "@/lib/analyzer";
import { requireAdminApi } from "@/lib/auth";
import {
  getFallbackStore,
  isDatabaseConfigured,
  mapRepositoryRow,
  queryRows,
  recordAuditLog
} from "@/lib/db";
import { CATEGORY_STATUSES, RepositoryRecord } from "@/lib/types";
import {
  adminVerifySchema,
  paginationSchema,
  sanitizePlainText
} from "@/lib/validation";

export const dynamic = "force-dynamic";

const TRENDING_THRESHOLD_24H = 5;

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, false);
  if (!auth.ok) return auth.response;

  try {
    const sp = request.nextUrl.searchParams;
    const scopeRaw = sp.get("scope") || "queue";
    const scope =
      scopeRaw === "published" || scopeRaw === "all" ? scopeRaw : "queue";
    const sortRaw = sp.get("sort") || "trending";
    const sort = sortRaw === "latest" ? "latest" : "trending";

    const parsed = paginationSchema.safeParse({
      limit: sp.get("limit") ?? 20,
      offset: sp.get("offset") ?? 0,
      q: sp.get("q") ?? "",
      category: sp.get("category") ?? "ALL"
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parameter antrean tidak valid." },
        { status: 400 }
      );
    }

    const { limit, offset, q, category } = parsed.data;
    const validCategory =
      category !== "ALL" &&
      (CATEGORY_STATUSES as readonly string[]).includes(category)
        ? category
        : "ALL";

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const cutoff24h = Date.now() - 24 * 3600_000;
      const checks24hMap = new Map<number, number>();
      for (const chk of store.userChecks) {
        if (
          chk.repository_id !== null &&
          new Date(chk.checked_at).getTime() >= cutoff24h
        ) {
          checks24hMap.set(
            chk.repository_id,
            (checks24hMap.get(chk.repository_id) || 0) + 1
          );
        }
      }

      const qLower = q.toLowerCase();
      const enriched: RepositoryRecord[] = store.repositories
        .filter((r) => {
          if (scope === "queue") return !r.is_published;
          if (scope === "published") return r.is_published;
          return true;
        })
        .filter((r) =>
          validCategory === "ALL" ? true : r.category_status === validCategory
        )
        .filter((r) => {
          if (!qLower) return true;
          return (
            r.claim_title.toLowerCase().includes(qLower) ||
            r.claim_text.toLowerCase().includes(qLower) ||
            r.report_code.toLowerCase().includes(qLower)
          );
        })
        .map((r) => {
          const c24 = checks24hMap.get(r.id) || 0;
          return {
            ...r,
            checks_24h: c24,
            is_trending: c24 >= TRENDING_THRESHOLD_24H
          };
        });

      enriched.sort((a, b) => {
        if (sort === "trending") {
          const diff = (b.checks_24h || 0) - (a.checks_24h || 0);
          if (diff !== 0) return diff;
        }
        return b.updated_at.localeCompare(a.updated_at);
      });

      const pageItems = enriched.slice(offset, offset + limit);
      const duplicateClusters =
        scope === "queue"
          ? clusterQueueDuplicates(enriched).filter(
              (c) => c.duplicates.length > 0
            )
          : [];

      return NextResponse.json({
        items: pageItems,
        total: enriched.length,
        has_more: offset + pageItems.length < enriched.length,
        trending_count: enriched.filter((i) => i.is_trending).length,
        duplicate_clusters: duplicateClusters,
        fallback_mode: true
      });
    }

    const conditions: string[] = [];
    const params: unknown[] = [];
    if (scope === "queue") {
      conditions.push("vr.is_published = FALSE");
    } else if (scope === "published") {
      conditions.push("vr.is_published = TRUE");
    }
    if (validCategory !== "ALL") {
      params.push(validCategory);
      conditions.push("vr.category_status = $" + params.length);
    }
    if (q) {
      params.push("%" + q + "%");
      const idx = "$" + params.length;
      conditions.push(
        "(vr.claim_title ILIKE " +
          idx +
          " OR vr.claim_text ILIKE " +
          idx +
          " OR vr.report_code ILIKE " +
          idx +
          ")"
      );
    }

    const whereClause =
      conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";
    const orderClause =
      sort === "trending"
        ? "ORDER BY checks_24h DESC, vr.updated_at DESC"
        : "ORDER BY vr.updated_at DESC";

    const countRows = await queryRows<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM verified_repository vr " + whereClause,
      params
    );
    const total = Number(countRows[0]?.total ?? 0);

    const listParams = [...params, limit, offset];
    const limitIdx = "$" + (params.length + 1);
    const offsetIdx = "$" + (params.length + 2);

    const rows = await queryRows<Record<string, unknown>>(
      "SELECT vr.*, COALESCE(uc.checks_24h, 0)::int AS checks_24h FROM verified_repository vr LEFT JOIN (SELECT repository_id, COUNT(*)::int AS checks_24h FROM user_checks WHERE checked_at >= NOW() - INTERVAL '24 hours' GROUP BY repository_id) uc ON uc.repository_id = vr.id " +
        whereClause +
        " " +
        orderClause +
        " LIMIT " +
        limitIdx +
        " OFFSET " +
        offsetIdx,
      listParams
    );

    const items = rows.map((row) => {
      const mapped = mapRepositoryRow(row);
      const c24 = Number(row.checks_24h ?? 0);
      return {
        ...mapped,
        checks_24h: c24,
        is_trending: c24 >= TRENDING_THRESHOLD_24H
      };
    });

    const duplicateClusters =
      scope === "queue"
        ? clusterQueueDuplicates(items).filter((c) => c.duplicates.length > 0)
        : [];

    return NextResponse.json({
      items,
      total,
      has_more: offset + items.length < total,
      trending_count: items.filter((i) => i.is_trending).length,
      duplicate_clusters: duplicateClusters,
      fallback_mode: false
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat antrean moderasi." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, true);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = adminVerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Data moderasi tidak valid."
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (data.action === "ARCHIVE_DELETE") {
      if (!isDatabaseConfigured()) {
        const store = getFallbackStore();
        const idx = store.repositories.findIndex((r) => r.id === data.id);
        if (idx === -1) {
          return NextResponse.json(
            { error: "Laporan tidak ditemukan." },
            { status: 404 }
          );
        }
        const removed = store.repositories[idx];
        store.repositories.splice(idx, 1);
        await recordAuditLog({
          actionType: "DELETE_SPAM_QUEUE",
          targetEntity: "verified_repository",
          targetId: removed.report_code,
          actionDetail: "Menghapus entri spam/duplikat oleh " + auth.session.sub + ".",
          ipHash: auth.ipHash
        });
        return NextResponse.json({ ok: true, deleted_id: data.id });
      }

      const deleted = await queryRows<{ report_code: string }>(
        "DELETE FROM verified_repository WHERE id = $1 RETURNING report_code",
        [data.id]
      );
      if (!deleted[0]) {
        return NextResponse.json(
          { error: "Laporan tidak ditemukan." },
          { status: 404 }
        );
      }
      await recordAuditLog({
        actionType: "DELETE_SPAM_QUEUE",
        targetEntity: "verified_repository",
        targetId: deleted[0].report_code,
        actionDetail: "Menghapus entri antrean oleh " + auth.session.sub + ".",
        ipHash: auth.ipHash
      });
      return NextResponse.json({ ok: true, deleted_id: data.id });
    }

    const isPublish = data.action === "PUBLISH";
    const cleanTitle = data.claim_title
      ? sanitizePlainText(data.claim_title)
      : undefined;
    const cleanText = data.claim_text
      ? sanitizePlainText(data.claim_text)
      : undefined;
    const cleanSummary = data.verification_summary
      ? sanitizePlainText(data.verification_summary)
      : undefined;
    const evidenceLinks = data.evidence_links ?? [];

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const target = store.repositories.find((r) => r.id === data.id);
      if (!target) {
        return NextResponse.json(
          { error: "Laporan tidak ditemukan." },
          { status: 404 }
        );
      }
      if (cleanTitle) target.claim_title = cleanTitle;
      if (cleanText) target.claim_text = cleanText;
      if (data.category_status) target.category_status = data.category_status;
      if (cleanSummary !== undefined) target.verification_summary = cleanSummary;
      if (data.evidence_links) target.evidence_links = evidenceLinks;
      if (isPublish) target.is_published = true;
      target.updated_at = new Date().toISOString();

      await recordAuditLog({
        actionType: isPublish ? "PUBLISH_REPORT" : "UPDATE_DRAFT",
        targetEntity: "verified_repository",
        targetId: target.report_code,
        actionDetail:
          (isPublish ? "Menerbitkan laporan status " : "Memperbarui draf ") +
          target.category_status +
          " oleh " +
          auth.session.sub +
          " (" +
          target.evidence_links.length +
          " tautan bukti).",
        ipHash: auth.ipHash
      });

      return NextResponse.json({ ok: true, item: target });
    }

    const existingRows = await queryRows<Record<string, unknown>>(
      "SELECT * FROM verified_repository WHERE id = $1 LIMIT 1",
      [data.id]
    );
    if (!existingRows[0]) {
      return NextResponse.json(
        { error: "Laporan tidak ditemukan." },
        { status: 404 }
      );
    }
    const current = mapRepositoryRow(existingRows[0]);
    const nextTitle = cleanTitle ?? current.claim_title;
    const nextText = cleanText ?? current.claim_text;
    const nextStatus = data.category_status ?? current.category_status;
    const nextSummary =
      cleanSummary !== undefined ? cleanSummary : current.verification_summary;
    const nextEvidence =
      data.evidence_links !== undefined
        ? evidenceLinks
        : current.evidence_links;
    const nextPublished = isPublish ? true : current.is_published;

    const updatedRows = await queryRows<Record<string, unknown>>(
      "UPDATE verified_repository SET claim_title = $1, claim_text = $2, category_status = $3, verification_summary = $4, evidence_links = $5, is_published = $6, updated_at = NOW() WHERE id = $7 RETURNING *",
      [
        nextTitle,
        nextText,
        nextStatus,
        nextSummary,
        JSON.stringify(nextEvidence),
        nextPublished,
        data.id
      ]
    );

    const updated = mapRepositoryRow(updatedRows[0]);
    await recordAuditLog({
      actionType: isPublish ? "PUBLISH_REPORT" : "UPDATE_DRAFT",
      targetEntity: "verified_repository",
      targetId: updated.report_code,
      actionDetail:
        (isPublish ? "Menerbitkan laporan status " : "Memperbarui draf ") +
        updated.category_status +
        " oleh " +
        auth.session.sub +
        " (" +
        updated.evidence_links.length +
        " tautan bukti).",
      ipHash: auth.ipHash
    });

    return NextResponse.json({ ok: true, item: updated });
  } catch {
    return NextResponse.json(
      { error: "Gagal menyimpan keputusan verifikasi." },
      { status: 500 }
    );
  }
}

