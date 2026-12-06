import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  getFallbackStore,
  isDatabaseConfigured,
  queryRows,
  recordAuditLog
} from "@/lib/db";
import { OfficialAccountRecord } from "@/lib/types";
import { adminDirectorySchema, sanitizePlainText } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, false);
  if (!auth.ok) return auth.response;

  try {
    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      return NextResponse.json({
        items: [...store.officialAccounts].sort((a, b) => b.id - a.id)
      });
    }

    const rows = await queryRows<Record<string, unknown>>(
      "SELECT * FROM official_accounts ORDER BY id DESC",
      []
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

    return NextResponse.json({ items });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat daftar direktori akun resmi." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, true);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = adminDirectorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Data direktori akun resmi tidak valid."
        },
        { status: 400 }
      );
    }

    const entityName = sanitizePlainText(parsed.data.entity_name);
    const entityCategory = parsed.data.entity_category;
    const platform = parsed.data.platform;
    const officialHandle = sanitizePlainText(parsed.data.official_handle);
    const officialUrl = parsed.data.official_url.trim();
    const description = sanitizePlainText(parsed.data.description || "");
    const isVerified = parsed.data.is_verified;

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const created: OfficialAccountRecord = {
        id: store.nextIds.account++,
        entity_name: entityName,
        entity_category: entityCategory,
        platform,
        official_handle: officialHandle,
        official_url: officialUrl,
        description: description || null,
        is_verified: isVerified,
        created_at: new Date().toISOString()
      };
      store.officialAccounts.unshift(created);
      await recordAuditLog({
        actionType: "CREATE_OFFICIAL_ACCOUNT",
        targetEntity: "official_accounts",
        targetId: String(created.id),
        actionDetail:
          "Menambah akun resmi " +
          entityName +
          " (" +
          officialHandle +
          " - " +
          platform +
          ") oleh " +
          auth.session.sub +
          ".",
        ipHash: auth.ipHash
      });
      return NextResponse.json({ ok: true, item: created }, { status: 201 });
    }

    const inserted = await queryRows<Record<string, unknown>>(
      "INSERT INTO official_accounts (entity_name, entity_category, platform, official_handle, official_url, description, is_verified) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *",
      [
        entityName,
        entityCategory,
        platform,
        officialHandle,
        officialUrl,
        description || null,
        isVerified
      ]
    );
    const item: OfficialAccountRecord = {
      id: Number(inserted[0].id),
      entity_name: String(inserted[0].entity_name),
      entity_category: String(inserted[0].entity_category),
      platform: String(inserted[0].platform),
      official_handle: String(inserted[0].official_handle),
      official_url: String(inserted[0].official_url),
      description: inserted[0].description ? String(inserted[0].description) : null,
      is_verified: Boolean(inserted[0].is_verified),
      created_at:
        inserted[0].created_at instanceof Date
          ? inserted[0].created_at.toISOString()
          : String(inserted[0].created_at)
    };

    await recordAuditLog({
      actionType: "CREATE_OFFICIAL_ACCOUNT",
      targetEntity: "official_accounts",
      targetId: String(item.id),
      actionDetail:
        "Menambah akun resmi " +
        entityName +
        " (" +
        officialHandle +
        " - " +
        platform +
        ") oleh " +
        auth.session.sub +
        ".",
      ipHash: auth.ipHash
    });

    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Gagal menambahkan akun resmi." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, true);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = adminDirectorySchema.safeParse(body);
    if (!parsed.success || !parsed.data.id) {
      return NextResponse.json(
        { error: "ID dan data akun resmi tidak valid." },
        { status: 400 }
      );
    }

    const id = parsed.data.id;
    const entityName = sanitizePlainText(parsed.data.entity_name);
    const entityCategory = parsed.data.entity_category;
    const platform = parsed.data.platform;
    const officialHandle = sanitizePlainText(parsed.data.official_handle);
    const officialUrl = parsed.data.official_url.trim();
    const description = sanitizePlainText(parsed.data.description || "");
    const isVerified = parsed.data.is_verified;

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const target = store.officialAccounts.find((a) => a.id === id);
      if (!target) {
        return NextResponse.json(
          { error: "Akun resmi tidak ditemukan." },
          { status: 404 }
        );
      }
      target.entity_name = entityName;
      target.entity_category = entityCategory;
      target.platform = platform;
      target.official_handle = officialHandle;
      target.official_url = officialUrl;
      target.description = description || null;
      target.is_verified = isVerified;

      await recordAuditLog({
        actionType: "UPDATE_OFFICIAL_ACCOUNT",
        targetEntity: "official_accounts",
        targetId: String(id),
        actionDetail:
          "Memperbarui akun resmi " +
          entityName +
          " (aktif=" +
          String(isVerified) +
          ") oleh " +
          auth.session.sub +
          ".",
        ipHash: auth.ipHash
      });
      return NextResponse.json({ ok: true, item: target });
    }

    const updated = await queryRows<Record<string, unknown>>(
      "UPDATE official_accounts SET entity_name = $1, entity_category = $2, platform = $3, official_handle = $4, official_url = $5, description = $6, is_verified = $7 WHERE id = $8 RETURNING *",
      [
        entityName,
        entityCategory,
        platform,
        officialHandle,
        officialUrl,
        description || null,
        isVerified,
        id
      ]
    );
    if (!updated[0]) {
      return NextResponse.json(
        { error: "Akun resmi tidak ditemukan." },
        { status: 404 }
      );
    }

    const item: OfficialAccountRecord = {
      id: Number(updated[0].id),
      entity_name: String(updated[0].entity_name),
      entity_category: String(updated[0].entity_category),
      platform: String(updated[0].platform),
      official_handle: String(updated[0].official_handle),
      official_url: String(updated[0].official_url),
      description: updated[0].description ? String(updated[0].description) : null,
      is_verified: Boolean(updated[0].is_verified),
      created_at:
        updated[0].created_at instanceof Date
          ? updated[0].created_at.toISOString()
          : String(updated[0].created_at)
    };

    await recordAuditLog({
      actionType: "UPDATE_OFFICIAL_ACCOUNT",
      targetEntity: "official_accounts",
      targetId: String(id),
      actionDetail:
        "Memperbarui akun resmi " +
        entityName +
        " (aktif=" +
        String(isVerified) +
        ") oleh " +
        auth.session.sub +
        ".",
      ipHash: auth.ipHash
    });

    return NextResponse.json({ ok: true, item });
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui akun resmi." },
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
      return NextResponse.json({ error: "ID akun tidak valid." }, { status: 400 });
    }

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const idx = store.officialAccounts.findIndex((a) => a.id === id);
      if (idx === -1) {
        return NextResponse.json(
          { error: "Akun resmi tidak ditemukan." },
          { status: 404 }
        );
      }
      const removed = store.officialAccounts[idx];
      store.officialAccounts.splice(idx, 1);
      await recordAuditLog({
        actionType: "DELETE_OFFICIAL_ACCOUNT",
        targetEntity: "official_accounts",
        targetId: String(id),
        actionDetail:
          "Menghapus akun resmi " +
          removed.entity_name +
          " oleh " +
          auth.session.sub +
          ".",
        ipHash: auth.ipHash
      });
      return NextResponse.json({ ok: true, deleted_id: id });
    }

    const deleted = await queryRows<{ entity_name: string }>(
      "DELETE FROM official_accounts WHERE id = $1 RETURNING entity_name",
      [id]
    );
    if (!deleted[0]) {
      return NextResponse.json(
        { error: "Akun resmi tidak ditemukan." },
        { status: 404 }
      );
    }

    await recordAuditLog({
      actionType: "DELETE_OFFICIAL_ACCOUNT",
      targetEntity: "official_accounts",
      targetId: String(id),
      actionDetail:
        "Menghapus akun resmi " +
        deleted[0].entity_name +
        " oleh " +
        auth.session.sub +
        ".",
      ipHash: auth.ipHash
    });

    return NextResponse.json({ ok: true, deleted_id: id });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus akun resmi." },
      { status: 500 }
    );
  }
}

