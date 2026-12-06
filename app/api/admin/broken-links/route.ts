import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  getFallbackStore,
  isDatabaseConfigured,
  queryRows,
  recordAuditLog,
  runTransaction
} from "@/lib/db";
import { BrokenLinkReportRecord, safeParseJsonArray } from "@/lib/types";
import { adminBrokenLinkUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, false);
  if (!auth.ok) return auth.response;

  try {
    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const items: BrokenLinkReportRecord[] = store.brokenLinkReports
        .map((b) => {
          const repo = store.repositories.find((r) => r.id === b.repository_id);
          return {
            ...b,
            report_code: repo?.report_code || "-",
            claim_title: repo?.claim_title || "Laporan arsip",
            evidence_links: repo?.evidence_links || []
          };
        })
        .sort((a, b) => b.reported_at.localeCompare(a.reported_at));
      return NextResponse.json({ items });
    }

    const rows = await queryRows<Record<string, unknown>>(
      "SELECT blr.*, vr.report_code, vr.claim_title, vr.evidence_links FROM broken_link_reports blr LEFT JOIN verified_repository vr ON vr.id = blr.repository_id ORDER BY blr.reported_at DESC LIMIT 100",
      []
    );

    const items: BrokenLinkReportRecord[] = rows.map((r) => ({
      id: Number(r.id),
      repository_id: Number(r.repository_id),
      report_code: r.report_code ? String(r.report_code) : "-",
      claim_title: r.claim_title ? String(r.claim_title) : "Laporan arsip",
      evidence_links: safeParseJsonArray<string>(r.evidence_links as string | null),
      broken_url: String(r.broken_url),
      visitor_note: r.visitor_note ? String(r.visitor_note) : null,
      status: r.status as BrokenLinkReportRecord["status"],
      reported_at:
        r.reported_at instanceof Date
          ? r.reported_at.toISOString()
          : String(r.reported_at)
    }));

    return NextResponse.json({ items });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat daftar laporan tautan mati." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, true);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const parsed = adminBrokenLinkUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Data tindak lanjut tautan mati tidak valid."
        },
        { status: 400 }
      );
    }

    const { id, status } = parsed.data;
    const replacementUrl = (parsed.data.replacement_url || "").trim();

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      const target = store.brokenLinkReports.find((b) => b.id === id);
      if (!target) {
        return NextResponse.json(
          { error: "Laporan tautan mati tidak ditemukan." },
          { status: 404 }
        );
      }

      const repo = store.repositories.find((r) => r.id === target.repository_id);
      if (repo && replacementUrl) {
        const replaced = repo.evidence_links.map((link) =>
          link === target.broken_url ? replacementUrl : link
        );
        if (!replaced.includes(replacementUrl)) {
          replaced.push(replacementUrl);
        }
        repo.evidence_links = replaced;
        repo.updated_at = new Date().toISOString();
      }
      target.status = status;

      await recordAuditLog({
        actionType: "RESOLVE_BROKEN_LINK",
        targetEntity: "broken_link_reports",
        targetId: String(id),
        actionDetail:
          "Menindaklanjuti tautan mati #" +
          id +
          " pada " +
          (repo?.report_code || String(target.repository_id)) +
          " -> " +
          status +
          (replacementUrl ? " (URL diganti)" : "") +
          " oleh " +
          auth.session.sub +
          ".",
        ipHash: auth.ipHash
      });

      return NextResponse.json({ ok: true, item: target });
    }

    const existing = await queryRows<{
      id: number;
      repository_id: number;
      broken_url: string;
      report_code: string | null;
      evidence_links: string | null;
    }>(
      "SELECT blr.id, blr.repository_id, blr.broken_url, vr.report_code, vr.evidence_links FROM broken_link_reports blr LEFT JOIN verified_repository vr ON vr.id = blr.repository_id WHERE blr.id = $1 LIMIT 1",
      [id]
    );
    if (!existing[0]) {
      return NextResponse.json(
        { error: "Laporan tautan mati tidak ditemukan." },
        { status: 404 }
      );
    }

    const record = existing[0];
    if (replacementUrl) {
      const currentLinks = safeParseJsonArray<string>(record.evidence_links);
      const nextLinks = currentLinks.map((u) =>
        u === record.broken_url ? replacementUrl : u
      );
      if (!nextLinks.includes(replacementUrl)) {
        nextLinks.push(replacementUrl);
      }
      await runTransaction([
        {
          text: "UPDATE verified_repository SET evidence_links = $1, updated_at = NOW() WHERE id = $2",
          params: [JSON.stringify(nextLinks), record.repository_id]
        },
        {
          text: "UPDATE broken_link_reports SET status = $1 WHERE id = $2",
          params: [status, id]
        }
      ]);
    } else {
      await queryRows(
        "UPDATE broken_link_reports SET status = $1 WHERE id = $2",
        [status, id]
      );
    }

    await recordAuditLog({
      actionType: "RESOLVE_BROKEN_LINK",
      targetEntity: "broken_link_reports",
      targetId: String(id),
      actionDetail:
        "Menindaklanjuti tautan mati #" +
        id +
        " pada " +
        (record.report_code || String(record.repository_id)) +
        " -> " +
        status +
        (replacementUrl ? " (URL diganti)" : "") +
        " oleh " +
        auth.session.sub +
        ".",
      ipHash: auth.ipHash
    });

    return NextResponse.json({ ok: true, id, status });
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui laporan tautan mati." },
      { status: 500 }
    );
  }
}

