import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { getFallbackStore, isDatabaseConfigured, queryRows } from "@/lib/db";
import { AdminAuditLogRecord } from "@/lib/types";
import { paginationSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, false);
  if (!auth.ok) return auth.response;

  try {
    const sp = request.nextUrl.searchParams;
    const parsed = paginationSchema.safeParse({
      limit: sp.get("limit") ?? 30,
      offset: sp.get("offset") ?? 0
    });
    const limit = parsed.success ? parsed.data.limit : 30;
    const offset = parsed.success ? parsed.data.offset : 0;

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const sorted = [...store.auditLogs].sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      );
      const slice = sorted.slice(offset, offset + limit);
      return NextResponse.json({
        items: slice,
        total: sorted.length,
        has_more: offset + slice.length < sorted.length
      });
    }

    const [countRows, rows] = await Promise.all([
      queryRows<{ total: number }>(
        "SELECT COUNT(*)::int AS total FROM admin_audit_logs",
        []
      ),
      queryRows<Record<string, unknown>>(
        "SELECT id, action_type, target_entity, target_id, action_detail, ip_hash, created_at FROM admin_audit_logs ORDER BY created_at DESC LIMIT $1 OFFSET $2",
        [limit, offset]
      )
    ]);

    const total = Number(countRows[0]?.total ?? 0);
    const items: AdminAuditLogRecord[] = rows.map((r) => ({
      id: Number(r.id),
      action_type: String(r.action_type),
      target_entity: String(r.target_entity),
      target_id: String(r.target_id),
      action_detail: String(r.action_detail),
      ip_hash: r.ip_hash ? String(r.ip_hash) : null,
      created_at:
        r.created_at instanceof Date
          ? r.created_at.toISOString()
          : String(r.created_at)
    }));

    return NextResponse.json({
      items,
      total,
      has_more: offset + items.length < total
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat log audit keamanan admin." },
      { status: 500 }
    );
  }
}

