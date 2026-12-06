import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import {
  getFallbackStore,
  isDatabaseConfigured,
  mapRepositoryRow,
  queryRows,
  recordAuditLog
} from "@/lib/db";
import {
  CATEGORY_STATUSES,
  RepositoryRecord,
  formatJakartaDateTime,
  sanitizeCsvCell
} from "@/lib/types";
import { adminReportQuerySchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

function getJakartaMonthRangeIso(year: number, month: number): {
  startIso: string;
  endIso: string;
} {
  const mm = String(month).padStart(2, "0");
  const start = new Date(year + "-" + mm + "-01T00:00:00+07:00");
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextMm = String(nextMonth).padStart(2, "0");
  const end = new Date(nextYear + "-" + nextMm + "-01T00:00:00+07:00");
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString()
  };
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireAdminApi(request, false);
  if (!auth.ok) return auth.response;

  try {
    const nowJakarta = new Date(
      new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" })
    );
    const sp = request.nextUrl.searchParams;
    const parsed = adminReportQuerySchema.safeParse({
      month: sp.get("month") ?? nowJakarta.getMonth() + 1,
      year: sp.get("year") ?? nowJakarta.getFullYear(),
      format: sp.get("format") ?? "json"
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parameter bulan atau tahun laporan tidak valid." },
        { status: 400 }
      );
    }

    const { month, year, format } = parsed.data;
    const { startIso, endIso } = getJakartaMonthRangeIso(year, month);
    const startMs = new Date(startIso).getTime();
    const endMs = new Date(endIso).getTime();

    let periodRepos: RepositoryRecord[] = [];
    let totalChecksInPeriod = 0;

    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      periodRepos = store.repositories.filter((r) => {
        const t = new Date(r.created_at).getTime();
        return t >= startMs && t < endMs;
      });
      totalChecksInPeriod = store.userChecks.filter((c) => {
        const t = new Date(c.checked_at).getTime();
        return t >= startMs && t < endMs;
      }).length;
    } else {
      const [repoRows, checkCountRows] = await Promise.all([
        queryRows<Record<string, unknown>>(
          "SELECT * FROM verified_repository WHERE created_at >= $1 AND created_at < $2 ORDER BY created_at DESC",
          [startIso, endIso]
        ),
        queryRows<{ total: number }>(
          "SELECT COUNT(*)::int AS total FROM user_checks WHERE checked_at >= $1 AND checked_at < $2",
          [startIso, endIso]
        )
      ]);
      periodRepos = repoRows.map(mapRepositoryRow);
      totalChecksInPeriod = Number(checkCountRows[0]?.total ?? 0);
    }

    const publishedRepos = periodRepos.filter((r) => r.is_published);

    const categoryDistribution: Record<string, number> = {};
    for (const cat of CATEGORY_STATUSES) {
      categoryDistribution[cat] = 0;
    }
    for (const r of publishedRepos) {
      categoryDistribution[r.category_status] =
        (categoryDistribution[r.category_status] || 0) + 1;
    }

    const platformMap = new Map<string, number>();
    const triggerMap = new Map<string, number>();
    let totalTurnaroundHours = 0;
    let turnaroundCount = 0;

    for (const r of periodRepos) {
      platformMap.set(r.platform, (platformMap.get(r.platform) || 0) + 1);
      for (const trig of r.detected_triggers) {
        triggerMap.set(trig.label, (triggerMap.get(trig.label) || 0) + 1);
      }
      if (r.is_published) {
        const diffMs =
          new Date(r.updated_at).getTime() - new Date(r.created_at).getTime();
        if (diffMs >= 0) {
          totalTurnaroundHours += diffMs / 3600_000;
          turnaroundCount += 1;
        }
      }
    }

    const platformDistribution = Array.from(platformMap.entries())
      .map(([platform, count]) => ({ platform, count }))
      .sort((a, b) => b.count - a.count);

    const topTriggers = Array.from(triggerMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const avgTurnaroundHours =
      turnaroundCount > 0
        ? Number((totalTurnaroundHours / turnaroundCount).toFixed(2))
        : 0;

    if (format === "csv") {
      await recordAuditLog({
        actionType: "EXPORT_MONTHLY_CSV",
        targetEntity: "monthly_report",
        targetId: year + "-" + String(month).padStart(2, "0"),
        actionDetail:
          "Mengunduh CSV rekap transparansi bulanan periode " +
          String(month).padStart(2, "0") +
          "/" +
          year +
          " (" +
          periodRepos.length +
          " baris) oleh " +
          auth.session.sub +
          ".",
        ipHash: auth.ipHash
      });

      const headers = [
        "Kode Laporan",
        "Judul Klaim",
        "Platform",
        "Akun Sumber",
        "Kategori Status",
        "Skor Risiko",
        "Jumlah Pengecekan",
        "Status Publikasi",
        "Tanggal Masuk (WIB)",
        "Tanggal Diperbarui (WIB)",
        "Ringkasan Verifikasi"
      ];

      const lines: string[] = [headers.map(sanitizeCsvCell).join(",")];
      for (const item of periodRepos) {
        const row = [
          item.report_code,
          item.claim_title,
          item.platform,
          item.source_account || "-",
          item.category_status,
          item.risk_score,
          item.check_count,
          item.is_published ? "DIPUBLIKASIKAN" : "ANTREAN",
          formatJakartaDateTime(item.created_at),
          formatJakartaDateTime(item.updated_at),
          item.verification_summary || "-"
        ];
        lines.push(row.map(sanitizeCsvCell).join(","));
      }

      const filename =
        "tilikfakta-rekap-" + year + "-" + String(month).padStart(2, "0") + ".csv";

      return new NextResponse("\uFEFF" + lines.join("\r\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="' + filename + '"',
          "Cache-Control": "no-store"
        }
      });
    }

    return NextResponse.json({
      period: {
        month,
        year,
        timezone: "Asia/Jakarta",
        generated_at_wib: formatJakartaDateTime(new Date())
      },
      summary: {
        total_claims_recorded: periodRepos.length,
        total_user_checks: totalChecksInPeriod,
        total_published: publishedRepos.length,
        avg_verification_hours: avgTurnaroundHours
      },
      category_distribution: categoryDistribution,
      platform_distribution: platformDistribution,
      top_triggers: topTriggers,
      records: periodRepos.map((r) => ({
        id: r.id,
        report_code: r.report_code,
        claim_title: r.claim_title,
        platform: r.platform,
        category_status: r.category_status,
        risk_score: r.risk_score,
        check_count: r.check_count,
        is_published: r.is_published,
        created_at: r.created_at,
        updated_at: r.updated_at
      }))
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal menyusun laporan transparansi bulanan." },
      { status: 500 }
    );
  }
}

