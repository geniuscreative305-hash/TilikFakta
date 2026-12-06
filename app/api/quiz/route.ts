import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import {
  getFallbackStore,
  isDatabaseConfigured,
  mapRepositoryRow,
  queryRows
} from "@/lib/db";
import { RepositoryRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit({
      key: "public-quiz:" + ip,
      maxRequests: 30,
      windowMs: 60 * 1000
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan kuis. Coba lagi sebentar lagi." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    let cases: RepositoryRecord[] = [];
    if (!isDatabaseConfigured()) {
      const store = getFallbackStore();
      cases = shuffleArray(store.repositories.filter((r) => r.is_published)).slice(
        0,
        5
      );
    } else {
      const rows = await queryRows<Record<string, unknown>>(
        "SELECT * FROM verified_repository WHERE is_published = TRUE ORDER BY RANDOM() LIMIT 5",
        []
      );
      cases = rows.map(mapRepositoryRow);
    }

    return NextResponse.json({
      total: cases.length,
      cases: cases.map((item) => ({
        id: item.id,
        report_code: item.report_code,
        platform: item.platform,
        source_account: item.source_account,
        source_url: item.source_url,
        claim_title: item.claim_title,
        claim_text: item.claim_text,
        risk_score: item.risk_score,
        forensic_hints: item.detected_triggers.map((t) => ({
          type: t.type,
          label: t.label,
          detail: t.detail
        })),
        answer_category: item.category_status,
        verification_summary: item.verification_summary,
        evidence_links: item.evidence_links,
        updated_at: item.updated_at
      }))
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat paket studi kasus simulasi." },
      { status: 500 }
    );
  }
}

