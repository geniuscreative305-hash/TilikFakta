import { NextResponse } from "next/server";
import {
  getLatestPublishedReports,
  getPublicSiteUrl
} from "@/lib/repository-service";
import { CATEGORY_META, formatJakartaDateTime } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const siteUrl = getPublicSiteUrl();
    const items = await getLatestPublishedReports(20);

    const feed = {
      version: "https://jsonfeed.org/version/1.1",
      title: "TilikFakta - Arsip Cek Fakta Publik",
      home_page_url: siteUrl,
      feed_url: siteUrl + "/api/feed.json",
      description:
        "Pembaruan 20 hasil verifikasi klaim publik terbaru dari meja redaksi TilikFakta.",
      language: "id-ID",
      items: items.map((item) => {
        const meta = CATEGORY_META[item.category_status];
        const reportUrl = siteUrl + "/laporan/" + item.report_code;
        return {
          id: item.report_code,
          url: reportUrl,
          title: "[" + meta.shortLabel + "] " + item.claim_title,
          summary:
            item.verification_summary ||
            "Laporan verifikasi TilikFakta untuk klaim di " + item.platform + ".",
          content_text:
            "Kode Laporan: " +
            item.report_code +
            "\nStatus: " +
            meta.label +
            "\nPlatform: " +
            item.platform +
            "\nDiperbarui: " +
            formatJakartaDateTime(item.updated_at) +
            "\n\nRingkasan Verifikasi:\n" +
            (item.verification_summary || "-") +
            "\n\nTautan Bukti:\n" +
            item.evidence_links.join("\n"),
          date_published: item.created_at,
          date_modified: item.updated_at,
          tags: [item.category_status, item.platform],
          _tilikfakta: {
            report_code: item.report_code,
            category_status: item.category_status,
            platform: item.platform,
            evidence_links: item.evidence_links
          }
        };
      })
    };

    return NextResponse.json(feed, {
      status: 200,
      headers: {
        "Content-Type": "application/feed+json; charset=utf-8",
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600"
      }
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghasilkan JSON Feed publik." },
      { status: 500 }
    );
  }
}
