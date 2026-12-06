import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { getFallbackStore, isDatabaseConfigured, queryRows } from "@/lib/db";
import { brokenLinkReportSchema, sanitizePlainText } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit({
      key: "public-broken-link:" + ip,
      maxRequests: 12,
      windowMs: 10 * 60 * 1000,
      blockDurationMs: 10 * 60 * 1000
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Terlalu banyak laporan tautan mati. Coba lagi dalam " +
            rate.retryAfterSeconds +
            " detik."
        },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = brokenLinkReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Data laporan tautan mati tidak valid."
        },
        { status: 400 }
      );
    }

    const repositoryId = parsed.data.repository_id;
    const brokenUrl = parsed.data.broken_url.trim();
    const visitorNote = sanitizePlainText(parsed.data.visitor_note || "");

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const repo = store.repositories.find(
        (r) => r.id === repositoryId && r.is_published
      );
      if (!repo) {
        return NextResponse.json(
          { error: "Laporan arsip tidak ditemukan." },
          { status: 404 }
        );
      }
      const created = {
        id: store.nextIds.broken++,
        repository_id: repositoryId,
        broken_url: brokenUrl,
        visitor_note: visitorNote || null,
        status: "TERBUKA" as const,
        reported_at: new Date().toISOString()
      };
      store.brokenLinkReports.unshift(created);
      return NextResponse.json(
        {
          message:
            "Laporan tautan mati berhasil dikirim ke tim verifikator redaksi.",
          id: created.id
        },
        { status: 201 }
      );
    }

    const exists = await queryRows<{ id: number }>(
      "SELECT id FROM verified_repository WHERE id = $1 AND is_published = TRUE LIMIT 1",
      [repositoryId]
    );
    if (!exists[0]) {
      return NextResponse.json(
        { error: "Laporan arsip tidak ditemukan." },
        { status: 404 }
      );
    }

    const inserted = await queryRows<{ id: number }>(
      "INSERT INTO broken_link_reports (repository_id, broken_url, visitor_note, status) VALUES ($1, $2, $3, 'TERBUKA') RETURNING id",
      [repositoryId, brokenUrl, visitorNote || null]
    );

    return NextResponse.json(
      {
        message:
          "Laporan tautan mati berhasil dikirim ke tim verifikator redaksi.",
        id: Number(inserted[0]?.id)
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal mencatat laporan tautan mati." },
      { status: 500 }
    );
  }
}

