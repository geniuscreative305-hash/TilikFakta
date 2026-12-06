import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  getFallbackStore,
  isDatabaseConfigured,
  queryRows,
  recordAuditLog
} from "@/lib/db";
import { HeuristicPatternRecord, PATTERN_TYPES } from "@/lib/types";
import { adminPatternSchema, sanitizePlainText } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, false);
  if (!auth.ok) return auth.response;

  try {
    const typeFilter = request.nextUrl.searchParams.get("type") || "ALL";
    const validType =
      typeFilter !== "ALL" &&
      (PATTERN_TYPES as readonly string[]).includes(typeFilter)
        ? typeFilter
        : "ALL";

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const items = store.patterns
        .filter((p) => (validType === "ALL" ? true : p.category_type === validType))
        .sort((a, b) => b.id - a.id);
      return NextResponse.json({ items });
    }

    const rows =
      validType === "ALL"
        ? await queryRows<Record<string, unknown>>(
            "SELECT * FROM heuristic_patterns ORDER BY category_type ASC, id DESC",
            []
          )
        : await queryRows<Record<string, unknown>>(
            "SELECT * FROM heuristic_patterns WHERE category_type = $1 ORDER BY id DESC",
            [validType]
          );

    const items: HeuristicPatternRecord[] = rows.map((r) => ({
      id: Number(r.id),
      keyword_or_pattern: String(r.keyword_or_pattern),
      category_type: r.category_type as HeuristicPatternRecord["category_type"],
      weight_score: Number(r.weight_score),
      is_active: Boolean(r.is_active),
      created_at:
        r.created_at instanceof Date
          ? r.created_at.toISOString()
          : String(r.created_at)
    }));

    return NextResponse.json({ items });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat kamus pola heuristik." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, true);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = adminPatternSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pola tidak valid." },
        { status: 400 }
      );
    }

    const keyword = sanitizePlainText(parsed.data.keyword_or_pattern).toLowerCase();
    const categoryType = parsed.data.category_type;
    const weightScore = parsed.data.weight_score;
    const isActive = parsed.data.is_active;

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      if (store.patterns.some((p) => p.keyword_or_pattern === keyword)) {
        return NextResponse.json(
          { error: "Kata atau domain pola tersebut sudah terdaftar." },
          { status: 409 }
        );
      }
      const created: HeuristicPatternRecord = {
        id: store.nextIds.pattern++,
        keyword_or_pattern: keyword,
        category_type: categoryType,
        weight_score: weightScore,
        is_active: isActive,
        created_at: new Date().toISOString()
      };
      store.patterns.unshift(created);
      await recordAuditLog({
        actionType: "CREATE_PATTERN",
        targetEntity: "heuristic_patterns",
        targetId: String(created.id),
        actionDetail:
          "Menambah pola " +
          categoryType +
          ": " +
          keyword +
          " (bobot " +
          weightScore +
          ") oleh " +
          auth.session.sub +
          ".",
        ipHash: auth.ipHash
      });
      return NextResponse.json({ ok: true, item: created }, { status: 201 });
    }

    const inserted = await queryRows<Record<string, unknown>>(
      "INSERT INTO heuristic_patterns (keyword_or_pattern, category_type, weight_score, is_active) VALUES ($1, $2, $3, $4) RETURNING *",
      [keyword, categoryType, weightScore, isActive]
    );
    const item: HeuristicPatternRecord = {
      id: Number(inserted[0].id),
      keyword_or_pattern: String(inserted[0].keyword_or_pattern),
      category_type: inserted[0]
        .category_type as HeuristicPatternRecord["category_type"],
      weight_score: Number(inserted[0].weight_score),
      is_active: Boolean(inserted[0].is_active),
      created_at:
        inserted[0].created_at instanceof Date
          ? inserted[0].created_at.toISOString()
          : String(inserted[0].created_at)
    };

    await recordAuditLog({
      actionType: "CREATE_PATTERN",
      targetEntity: "heuristic_patterns",
      targetId: String(item.id),
      actionDetail:
        "Menambah pola " +
        categoryType +
        ": " +
        keyword +
        " (bobot " +
        weightScore +
        ") oleh " +
        auth.session.sub +
        ".",
      ipHash: auth.ipHash
    });

    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Gagal menambah pola heuristik. Pastikan tidak duplikat." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, true);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = adminPatternSchema.safeParse(body);
    if (!parsed.success || !parsed.data.id) {
      return NextResponse.json(
        { error: "ID dan data pola tidak valid." },
        { status: 400 }
      );
    }

    const id = parsed.data.id;
    const keyword = sanitizePlainText(parsed.data.keyword_or_pattern).toLowerCase();
    const categoryType = parsed.data.category_type;
    const weightScore = parsed.data.weight_score;
    const isActive = parsed.data.is_active;

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const target = store.patterns.find((p) => p.id === id);
      if (!target) {
        return NextResponse.json(
          { error: "Pola tidak ditemukan." },
          { status: 404 }
        );
      }
      target.keyword_or_pattern = keyword;
      target.category_type = categoryType;
      target.weight_score = weightScore;
      target.is_active = isActive;

      await recordAuditLog({
        actionType: "UPDATE_PATTERN",
        targetEntity: "heuristic_patterns",
        targetId: String(id),
        actionDetail:
          "Memperbarui pola " +
          keyword +
          " (" +
          categoryType +
          ", bobot " +
          weightScore +
          ", aktif=" +
          String(isActive) +
          ") oleh " +
          auth.session.sub +
          ".",
        ipHash: auth.ipHash
      });
      return NextResponse.json({ ok: true, item: target });
    }

    const updated = await queryRows<Record<string, unknown>>(
      "UPDATE heuristic_patterns SET keyword_or_pattern = $1, category_type = $2, weight_score = $3, is_active = $4 WHERE id = $5 RETURNING *",
      [keyword, categoryType, weightScore, isActive, id]
    );
    if (!updated[0]) {
      return NextResponse.json(
        { error: "Pola tidak ditemukan." },
        { status: 404 }
      );
    }

    const item: HeuristicPatternRecord = {
      id: Number(updated[0].id),
      keyword_or_pattern: String(updated[0].keyword_or_pattern),
      category_type: updated[0]
        .category_type as HeuristicPatternRecord["category_type"],
      weight_score: Number(updated[0].weight_score),
      is_active: Boolean(updated[0].is_active),
      created_at:
        updated[0].created_at instanceof Date
          ? updated[0].created_at.toISOString()
          : String(updated[0].created_at)
    };

    await recordAuditLog({
      actionType: "UPDATE_PATTERN",
      targetEntity: "heuristic_patterns",
      targetId: String(id),
      actionDetail:
        "Memperbarui pola " +
        keyword +
        " (" +
        categoryType +
        ", bobot " +
        weightScore +
        ", aktif=" +
        String(isActive) +
        ") oleh " +
        auth.session.sub +
        ".",
      ipHash: auth.ipHash
    });

    return NextResponse.json({ ok: true, item });
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui pola heuristik." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, true);
  if (!auth.ok) return auth.response;

  try {
    const idRaw = request.nextUrl.searchParams.get("id");
    const id = Number.parseInt(idRaw || "", 10);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID pola tidak valid." }, { status: 400 });
    }

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const idx = store.patterns.findIndex((p) => p.id === id);
      if (idx === -1) {
        return NextResponse.json(
          { error: "Pola tidak ditemukan." },
          { status: 404 }
        );
      }
      const removed = store.patterns[idx];
      store.patterns.splice(idx, 1);
      await recordAuditLog({
        actionType: "DELETE_PATTERN",
        targetEntity: "heuristic_patterns",
        targetId: String(id),
        actionDetail:
          "Menghapus pola " +
          removed.keyword_or_pattern +
          " oleh " +
          auth.session.sub +
          ".",
        ipHash: auth.ipHash
      });
      return NextResponse.json({ ok: true, deleted_id: id });
    }

    const deleted = await queryRows<{ keyword_or_pattern: string }>(
      "DELETE FROM heuristic_patterns WHERE id = $1 RETURNING keyword_or_pattern",
      [id]
    );
    if (!deleted[0]) {
      return NextResponse.json(
        { error: "Pola tidak ditemukan." },
        { status: 404 }
      );
    }

    await recordAuditLog({
      actionType: "DELETE_PATTERN",
      targetEntity: "heuristic_patterns",
      targetId: String(id),
      actionDetail:
        "Menghapus pola " +
        deleted[0].keyword_or_pattern +
        " oleh " +
        auth.session.sub +
        ".",
      ipHash: auth.ipHash
    });

    return NextResponse.json({ ok: true, deleted_id: id });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus pola heuristik." },
      { status: 500 }
    );
  }
}

