import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  getFallbackStore,
  isDatabaseConfigured,
  queryRows,
  recordAuditLog
} from "@/lib/db";
import { RightOfReplyRecord } from "@/lib/types";
import { adminReplyUpdateSchema, sanitizePlainText } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, false);
  if (!auth.ok) return auth.response;

  try {
    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const items: RightOfReplyRecord[] = store.rightOfReplies
        .map((r) => {
          const repo = store.repositories.find((x) => x.id === r.repository_id);
          return {
            ...r,
            report_code: repo?.report_code || "-",
            claim_title: repo?.claim_title || "Laporan arsip"
          };
        })
        .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
      return NextResponse.json({ items });
    }

    const rows = await queryRows<Record<string, unknown>>(
      "SELECT ror.*, vr.report_code, vr.claim_title FROM right_of_reply ror LEFT JOIN verified_repository vr ON vr.id = ror.repository_id ORDER BY ror.submitted_at DESC LIMIT 100",
      []
    );

    const items: RightOfReplyRecord[] = rows.map((r) => ({
      id: Number(r.id),
      repository_id: Number(r.repository_id),
      report_code: r.report_code ? String(r.report_code) : "-",
      claim_title: r.claim_title ? String(r.claim_title) : "Laporan arsip",
      sender_name: String(r.sender_name),
      sender_contact: String(r.sender_contact),
      clarification_text: String(r.clarification_text),
      supporting_evidence_url: String(r.supporting_evidence_url),
      review_status: r.review_status as RightOfReplyRecord["review_status"],
      admin_note: r.admin_note ? String(r.admin_note) : null,
      submitted_at:
        r.submitted_at instanceof Date
          ? r.submitted_at.toISOString()
          : String(r.submitted_at)
    }));

    return NextResponse.json({ items });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat daftar pengajuan Hak Jawab." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, true);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = adminReplyUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Data tinjauan Hak Jawab tidak valid."
        },
        { status: 400 }
      );
    }

    const { id, review_status: reviewStatus } = parsed.data;
    const adminNote = sanitizePlainText(parsed.data.admin_note);

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const target = store.rightOfReplies.find((r) => r.id === id);
      if (!target) {
        return NextResponse.json(
          { error: "Pengajuan Hak Jawab tidak ditemukan." },
          { status: 404 }
        );
      }
      target.review_status = reviewStatus;
      target.admin_note = adminNote;

      await recordAuditLog({
        actionType: "REVIEW_RIGHT_OF_REPLY",
        targetEntity: "right_of_reply",
        targetId: String(id),
        actionDetail:
          "Mengubah status Hak Jawab #" +
          id +
          " menjadi " +
          reviewStatus +
          " oleh " +
          auth.session.sub +
          ".",
        ipHash: auth.ipHash
      });

      return NextResponse.json({ ok: true, item: target });
    }

    const updated = await queryRows<Record<string, unknown>>(
      "UPDATE right_of_reply SET review_status = $1, admin_note = $2 WHERE id = $3 RETURNING *",
      [reviewStatus, adminNote, id]
    );
    if (!updated[0]) {
      return NextResponse.json(
        { error: "Pengajuan Hak Jawab tidak ditemukan." },
        { status: 404 }
      );
    }

    await recordAuditLog({
      actionType: "REVIEW_RIGHT_OF_REPLY",
      targetEntity: "right_of_reply",
      targetId: String(id),
      actionDetail:
        "Mengubah status Hak Jawab #" +
        id +
        " menjadi " +
        reviewStatus +
        " oleh " +
        auth.session.sub +
        ".",
      ipHash: auth.ipHash
    });

    return NextResponse.json({ ok: true, item: updated[0] });
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui status Hak Jawab." },
      { status: 500 }
    );
  }
}

