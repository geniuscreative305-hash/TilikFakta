import { NextRequest, NextResponse } from "next/server";
import {
  getFallbackStore,
  isDatabaseConfigured,
  mapRepositoryRow,
  queryRows
} from "@/lib/db";
import { CATEGORY_STATUSES, PLATFORMS } from "@/lib/types";
import { paginationSchema, reportCodeSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const searchParams = request.nextUrl.searchParams;
    const singleCode = searchParams.get("code");

    if (singleCode) {
      const parsedCode = reportCodeSchema.safeParse(singleCode);
      if (!parsedCode.success) {
        return NextResponse.json(
          { error: "Format kode laporan tidak valid." },
          { status: 400 }
        );
      }

      if (!isDatabaseConfigured()) {
        const store = getFallbackStore();
        const found = store.repositories.find(
          (r) => r.report_code === parsedCode.data && r.is_published
        );
        if (!found) {
          return NextResponse.json(
            { error: "Laporan arsip tidak ditemukan." },
            { status: 404 }
          );
        }
        return NextResponse.json({ item: found });
      }

      const rows = await queryRows<Record<string, unknown>>(
        "SELECT * FROM verified_repository WHERE report_code = $1 AND is_published = TRUE LIMIT 1",
        [parsedCode.data]
      );
      if (!rows[0]) {
        return NextResponse.json(
          { error: "Laporan arsip tidak ditemukan." },
          { status: 404 }
        );
      }
      return NextResponse.json({ item: mapRepositoryRow(rows[0]) });
    }

    const parsed = paginationSchema.safeParse({
      limit: searchParams.get("limit") ?? 10,
      offset: searchParams.get("offset") ?? 0,
      q: searchParams.get("q") ?? "",
      category: searchParams.get("category") ?? "ALL",
      platform: searchParams.get("platform") ?? "ALL"
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parameter pencarian tidak valid." },
        { status: 400 }
      );
    }

    const { limit, offset, q, category, platform } = parsed.data;
    const validCategory =
      category !== "ALL" &&
      (CATEGORY_STATUSES as readonly string[]).includes(category)
        ? category
        : "ALL";
    const validPlatform =
      platform !== "ALL" && (PLATFORMS as readonly string[]).includes(platform)
        ? platform
        : "ALL";

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const qLower = q.toLowerCase();
      const filtered = store.repositories
        .filter((r) => r.is_published)
        .filter((r) =>
          validCategory === "ALL" ? true : r.category_status === validCategory
        )
        .filter((r) =>
          validPlatform === "ALL" ? true : r.platform === validPlatform
        )
        .filter((r) => {
          if (!qLower) return true;
          return (
            r.claim_title.toLowerCase().includes(qLower) ||
            r.claim_text.toLowerCase().includes(qLower) ||
            r.report_code.toLowerCase().includes(qLower) ||
            (r.source_account || "").toLowerCase().includes(qLower)
          );
        })
        .sort((a, b) => {
          const upd = b.updated_at.localeCompare(a.updated_at);
          if (upd !== 0) return upd;
          const crt = b.created_at.localeCompare(a.created_at);
          if (crt !== 0) return crt;
          return b.id - a.id;
        });

      const slice = filtered.slice(offset, offset + limit);
      return NextResponse.json(
        {
          items: slice,
          total: filtered.length,
          limit,
          offset,
          has_more: offset + slice.length < filtered.length
        },
        {
          headers: { "Cache-Control": "no-store, max-age=0" }
        }
      );
    }

    const conditions: string[] = ["is_published = TRUE"];
    const params: unknown[] = [];

    if (validCategory !== "ALL") {
      params.push(validCategory);
      conditions.push("category_status = $" + params.length);
    }
    if (validPlatform !== "ALL") {
      params.push(validPlatform);
      conditions.push("platform = $" + params.length);
    }
    if (q) {
      params.push("%" + q + "%");
      const idx = "$" + params.length;
      conditions.push(
        "(claim_title ILIKE " +
          idx +
          " OR claim_text ILIKE " +
          idx +
          " OR report_code ILIKE " +
          idx +
          " OR COALESCE(source_account, '') ILIKE " +
          idx +
          ")"
      );
    }

    const whereClause = "WHERE " + conditions.join(" AND ");
    const countRows = await queryRows<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM verified_repository " + whereClause,
      params
    );
    const total = Number(countRows[0]?.total ?? 0);

    const listParams = [...params, limit, offset];
    const limitIdx = "$" + (params.length + 1);
    const offsetIdx = "$" + (params.length + 2);
    const rows = await queryRows<Record<string, unknown>>(
      "SELECT * FROM verified_repository " +
        whereClause +
        " ORDER BY updated_at DESC, created_at DESC, id DESC LIMIT " +
        limitIdx +
        " OFFSET " +
        offsetIdx,
      listParams
    );

    const items = rows.map(mapRepositoryRow);
    return NextResponse.json(
      {
        items,
        total,
        limit,
        offset,
        has_more: offset + items.length < total
      },
      {
        headers: { "Cache-Control": "no-store, max-age=0" }
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat katalog arsip cek fakta." },
      { status: 500 }
    );
  }
}

