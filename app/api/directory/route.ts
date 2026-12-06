import { NextRequest, NextResponse } from "next/server";
import { getFallbackStore, isDatabaseConfigured, queryRows } from "@/lib/db";
import { ENTITY_CATEGORIES, OfficialAccountRecord, PLATFORMS } from "@/lib/types";
import { paginationSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const searchParams = request.nextUrl.searchParams;
    const parsed = paginationSchema.safeParse({
      limit: searchParams.get("limit") ?? 12,
      offset: searchParams.get("offset") ?? 0,
      q: searchParams.get("q") ?? "",
      category: searchParams.get("category") ?? "ALL",
      platform: searchParams.get("platform") ?? "ALL"
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parameter direktori tidak valid." },
        { status: 400 }
      );
    }

    const { limit, offset, q, category, platform } = parsed.data;
    const validCategory =
      category !== "ALL" &&
      (ENTITY_CATEGORIES as readonly string[]).includes(category)
        ? category
        : "ALL";
    const validPlatform =
      platform !== "ALL" && (PLATFORMS as readonly string[]).includes(platform)
        ? platform
        : "ALL";

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const qLower = q.toLowerCase();
      const filtered = store.officialAccounts
        .filter((a) => a.is_verified)
        .filter((a) =>
          validCategory === "ALL" ? true : a.entity_category === validCategory
        )
        .filter((a) =>
          validPlatform === "ALL" ? true : a.platform === validPlatform
        )
        .filter((a) => {
          if (!qLower) return true;
          return (
            a.entity_name.toLowerCase().includes(qLower) ||
            a.official_handle.toLowerCase().includes(qLower) ||
            (a.description || "").toLowerCase().includes(qLower)
          );
        })
        .sort((a, b) => a.entity_name.localeCompare(b.entity_name));

      const slice = filtered.slice(offset, offset + limit);
      return NextResponse.json({
        items: slice,
        total: filtered.length,
        limit,
        offset,
        has_more: offset + slice.length < filtered.length
      });
    }

    const conditions: string[] = ["is_verified = TRUE"];
    const params: unknown[] = [];

    if (validCategory !== "ALL") {
      params.push(validCategory);
      conditions.push("entity_category = $" + params.length);
    }
    if (validPlatform !== "ALL") {
      params.push(validPlatform);
      conditions.push("platform = $" + params.length);
    }
    if (q) {
      params.push("%" + q + "%");
      const idx = "$" + params.length;
      conditions.push(
        "(entity_name ILIKE " +
          idx +
          " OR official_handle ILIKE " +
          idx +
          " OR COALESCE(description, '') ILIKE " +
          idx +
          ")"
      );
    }

    const whereClause = "WHERE " + conditions.join(" AND ");
    const countRows = await queryRows<{ total: number }>(
      "SELECT COUNT(*)::int AS total FROM official_accounts " + whereClause,
      params
    );
    const total = Number(countRows[0]?.total ?? 0);

    const listParams = [...params, limit, offset];
    const limitIdx = "$" + (params.length + 1);
    const offsetIdx = "$" + (params.length + 2);
    const rows = await queryRows<Record<string, unknown>>(
      "SELECT id, entity_name, entity_category, platform, official_handle, official_url, description, is_verified, created_at FROM official_accounts " +
        whereClause +
        " ORDER BY entity_name ASC LIMIT " +
        limitIdx +
        " OFFSET " +
        offsetIdx,
      listParams
    );

    const items: OfficialAccountRecord[] = rows.map((r) => ({
      id: Number(r.id),
      entity_name: String(r.entity_name),
      entity_category: String(r.entity_category),
      platform: String(r.platform),
      official_handle: String(r.official_handle),
      official_url: String(r.official_url),
      description: r.description ? String(r.description) : null,
      is_verified: Boolean(r.is_verified),
      created_at:
        r.created_at instanceof Date
          ? r.created_at.toISOString()
          : String(r.created_at)
    }));

    return NextResponse.json({
      items,
      total,
      limit,
      offset,
      has_more: offset + items.length < total
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat direktori akun resmi." },
      { status: 500 }
    );
  }
}

