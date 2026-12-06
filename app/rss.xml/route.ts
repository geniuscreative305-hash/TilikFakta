import { NextResponse } from "next/server";
import {
  getLatestPublishedReports,
  getPublicSiteUrl
} from "@/lib/repository-service";
import { CATEGORY_META, escapeXml } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const siteUrl = getPublicSiteUrl();
    const items = await getLatestPublishedReports(20);

    const xmlItems = items
      .map((item) => {
        const meta = CATEGORY_META[item.category_status];
        const link = siteUrl + "/laporan/" + item.report_code;
        const pubDate = new Date(item.updated_at).toUTCString();
        const title = "[" + meta.shortLabel + "] " + item.claim_title;
        const description =
          (item.verification_summary || item.claim_text) +
          " | Kode: " +
          item.report_code +
          " | Platform: " +
          item.platform;

        return (
          "    <item>\n" +
          "      <title>" +
          escapeXml(title) +
          "</title>\n" +
          "      <link>" +
          escapeXml(link) +
          "</link>\n" +
          '      <guid isPermaLink="true">' +
          escapeXml(link) +
          "</guid>\n" +
          "      <pubDate>" +
          escapeXml(pubDate) +
          "</pubDate>\n" +
          "      <category>" +
          escapeXml(item.category_status) +
          "</category>\n" +
          "      <category>" +
          escapeXml(item.platform) +
          "</category>\n" +
          "      <description>" +
          escapeXml(description) +
          "</description>\n" +
          "    </item>"
        );
      })
      .join("\n");

    const rssXml =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n' +
      "  <channel>\n" +
      "    <title>TilikFakta - Arsip Cek Fakta Publik</title>\n" +
      "    <link>" +
      escapeXml(siteUrl) +
      "</link>\n" +
      '    <atom:link href="' +
      escapeXml(siteUrl + "/rss.xml") +
      '" rel="self" type="application/rss+xml" />\n' +
      "    <description>Feed RSS 2.0 resmi berisi 20 hasil verifikasi publik terbaru dari redaksi TilikFakta.</description>\n" +
      "    <language>id-ID</language>\n" +
      "    <lastBuildDate>" +
      escapeXml(new Date().toUTCString()) +
      "</lastBuildDate>\n" +
      xmlItems +
      "\n  </channel>\n" +
      "</rss>\n";

    return new NextResponse(rssXml, {
      status: 200,
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600"
      }
    });
  } catch {
    return new NextResponse(
      '<?xml version="1.0" encoding="UTF-8"?><error>Gagal menghasilkan feed RSS.</error>',
      {
        status: 500,
        headers: { "Content-Type": "application/xml; charset=utf-8" }
      }
    );
  }
}

