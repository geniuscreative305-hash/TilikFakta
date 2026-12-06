import React from "react";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { StatusStamp } from "@/components/StatusStamp";
import {
  getPublicSiteUrl,
  getPublishedReportByCode
} from "@/lib/repository-service";
import { formatJakartaDateTime } from "@/lib/types";

export const dynamic = "force-dynamic";

interface EmbedPageProps {
  params: Promise<{ code: string }>;
}

export default async function EmbedBadgePage({ params }: EmbedPageProps) {
  const { code } = await params;
  const report = await getPublishedReportByCode(code);

  if (!report) {
    notFound();
  }

  const siteUrl = getPublicSiteUrl();
  const fullReportUrl = siteUrl + "/laporan/" + report.report_code;

  return (
    <div className="min-h-screen bg-paper text-ink p-4 flex flex-col justify-between border-t-4 border-t-editorial">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-rule">
          <BrandLogo variant="compact" size="sm" />
          <StatusStamp status={report.category_status} size="sm" />
        </div>

        <p className="font-mono text-[11px] text-graphite">
          <strong className="text-ink">{report.report_code}</strong> &middot;{" "}
          {report.platform} &middot; {formatJakartaDateTime(report.updated_at)}
        </p>

        <h1 className="font-serif text-base sm:text-lg font-bold text-ink leading-snug line-clamp-2">
          {report.claim_title}
        </h1>
      </div>

      <div className="pt-3 mt-3 border-t border-rule flex items-center justify-between gap-2 text-xs">
        <span className="font-mono text-[11px] text-graphite">
          Badge Cek Fakta Resmi TilikFakta
        </span>
        <a
          href={fullReportUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-editorial hover:underline"
        >
          <span>Baca Bukti Lengkap</span>
          <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

