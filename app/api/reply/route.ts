import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { getFallbackStore, isDatabaseConfigured, queryRows } from "@/lib/db";
import { rightOfReplySchema, sanitizePlainText } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit({
      key: "public-reply:" + ip,
      maxRequests: 8,
      windowMs: 10 * 60 * 1000,
      blockDurationMs: 15 * 60 * 1000
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Batas pengiriman Hak Jawab sementara tercapai. Silakan coba kembali dalam " +
            rate.retryAfterSeconds +
            " detik."
        },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = rightOfReplySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Isian Hak Jawab tidak valid."
        },
        { status: 400 }
      );
    }

    const repositoryId = parsed.data.repository_id;
    const senderName = sanitizePlainText(parsed.data.sender_name);
    const senderContact = sanitizePlainText(parsed.data.sender_contact);
    const clarificationText = sanitizePlainText(parsed.data.clarification_text);
    const supportingEvidenceUrl = parsed.data.supporting_evidence_url.trim();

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
        id: store.nextIds.reply++,
        repository_id: repositoryId,
        sender_name: senderName,
        sender_contact: senderContact,
        clarification_text: clarificationText,
        supporting_evidence_url: supportingEvidenceUrl,
        review_status: "MENUNGGU" as const,
        admin_note: null,
        submitted_at: new Date().toISOString()
      };
      store.rightOfReplies.unshift(created);
      return NextResponse.json(
        {
          message:
            "Pengajuan Hak Jawab telah diterima redaksi TilikFakta untuk ditinjau.",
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
      "INSERT INTO right_of_reply (repository_id, sender_name, sender_contact, clarification_text, supporting_evidence_url, review_status) VALUES ($1, $2, $3, $4, $5, 'MENUNGGU') RETURNING id",
      [
        repositoryId,
        senderName,
        senderContact,
        clarificationText,
        supportingEvidenceUrl
      ]
    );

    return NextResponse.json(
      {
        message:
          "Pengajuan Hak Jawab telah diterima redaksi TilikFakta untuk ditinjau.",
        id: Number(inserted[0]?.id)
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal mengirim pengajuan Hak Jawab." },
      { status: 500 }
    );
  }
}

