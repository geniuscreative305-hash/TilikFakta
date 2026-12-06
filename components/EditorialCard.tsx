"use client";

import React, { useState } from "react";
import { Download } from "lucide-react";
import {
  CATEGORY_META,
  RepositoryRecord,
  formatJakartaDateTime
} from "@/lib/types";
import { BrandLogo } from "./BrandLogo";
import { StatusStamp } from "./StatusStamp";
import { useToast } from "./ToastProvider";

interface EditorialCardProps {
  report: RepositoryRecord;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? current + " " + word : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

const TONE_PALETTE = {
  verified: { bg: "#E8F5EE", text: "#0F5132", border: "#0F5132" },
  warning: { bg: "#FEF3C7", text: "#92400E", border: "#92400E" },
  danger: { bg: "#FEE2E2", text: "#991B1B", border: "#991B1B" },
  info: { bg: "#DBEAFE", text: "#1E40AF", border: "#1E40AF" }
};

export function EditorialCard({ report }: EditorialCardProps) {
  const { pushToast } = useToast();
  const [downloading, setDownloading] = useState(false);
  const meta = CATEGORY_META[report.category_status];

  const handleDownloadPng = () => {
    setDownloading(true);
    try {
      const width = 1080;
      const height = 720;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas tidak tersedia.");

      // Warm Newsprint background
      ctx.fillStyle = "#F8F7F4";
      ctx.fillRect(0, 0, width, height);

      // Pure paper inner card
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(42, 42, width - 84, height - 84);
      ctx.strokeStyle = "#DCD9D0";
      ctx.lineWidth = 2;
      ctx.strokeRect(42, 42, width - 84, height - 84);

      // Top editorial forest accent bar
      ctx.fillStyle = "#1B4332";
      ctx.fillRect(42, 42, width - 84, 14);

      // Brand header
      ctx.fillStyle = "#1B4332";
      ctx.fillRect(80, 88, 42, 42);
      ctx.strokeStyle = "#F8F7F4";
      ctx.lineWidth = 3;
      ctx.strokeRect(88, 96, 26, 26);

      ctx.fillStyle = "#161615";
      ctx.font = "700 30px Georgia, serif";
      ctx.fillText("TilikFakta", 136, 118);

      ctx.fillStyle = "#5C5A54";
      ctx.font = "500 18px monospace";
      ctx.fillText(report.report_code + "  |  " + report.platform, 80, 166);

      // Verification stamp box
      const palette = TONE_PALETTE[meta.tone];
      const stampText = meta.shortLabel;
      ctx.font = "700 20px monospace";
      const stampWidth = ctx.measureText(stampText).width + 44;
      ctx.fillStyle = palette.bg;
      ctx.fillRect(width - 80 - stampWidth, 92, stampWidth, 44);
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2;
      ctx.strokeRect(width - 80 - stampWidth, 92, stampWidth, 44);
      ctx.fillStyle = palette.text;
      ctx.fillText(stampText, width - 80 - stampWidth + 22, 121);

      // Divider rule
      ctx.strokeStyle = "#DCD9D0";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(80, 192);
      ctx.lineTo(width - 80, 192);
      ctx.stroke();

      // Claim Title
      ctx.fillStyle = "#161615";
      ctx.font = "700 34px Georgia, serif";
      const titleLines = wrapCanvasText(ctx, report.claim_title, width - 160, 3);
      let y = 246;
      for (const line of titleLines) {
        ctx.fillText(line, 80, y);
        y += 44;
      }

      // Summary label
      y += 18;
      ctx.fillStyle = "#1B4332";
      ctx.font = "700 16px monospace";
      ctx.fillText("RINGKASAN VERIFIKASI REDAKSI", 80, y);
      y += 32;

      ctx.fillStyle = "#3B3A36";
      ctx.font = "400 22px system-ui, sans-serif";
      const summarySource =
        report.verification_summary ||
        "Laporan terverifikasi di arsip publik TilikFakta.";
      const summaryLines = wrapCanvasText(ctx, summarySource, width - 160, 5);
      for (const line of summaryLines) {
        ctx.fillText(line, 80, y);
        y += 32;
      }

      // Footer rule
      ctx.strokeStyle = "#DCD9D0";
      ctx.beginPath();
      ctx.moveTo(80, height - 114);
      ctx.lineTo(width - 80, height - 114);
      ctx.stroke();

      ctx.fillStyle = "#5C5A54";
      ctx.font = "500 17px monospace";
      ctx.fillText(
        "Diverifikasi: " +
          formatJakartaDateTime(report.updated_at) +
          "  |  Bukti pembanding: " +
          report.evidence_links.length +
          " tautan",
        80,
        height - 78
      );

      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = "tilikfakta-" + report.report_code + ".png";
      a.click();
      pushToast("Kartu ringkasan PNG berhasil diunduh.", "success");
    } catch {
      pushToast("Gagal mengunduh kartu ringkasan PNG.", "error");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="editorial-card overflow-hidden">
      <div className="h-1.5 bg-editorial" />
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-rule">
          <BrandLogo variant="compact" size="sm" />
          <StatusStamp status={report.category_status} size="md" />
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-graphite">
          <span className="font-semibold text-ink">{report.report_code}</span>
          <span>/</span>
          <span>{report.platform}</span>
          <span>/</span>
          <span>{formatJakartaDateTime(report.updated_at)}</span>
        </div>

        <h3 className="font-serif text-xl font-semibold text-ink leading-snug">
          {report.claim_title}
        </h3>

        <p className="text-sm text-graphite leading-relaxed">
          {report.verification_summary || meta.description}
        </p>

        <div className="pt-3 border-t border-rule flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-mono text-graphite">
            Kartu Ringkasan Redaksi TilikFakta ({report.evidence_links.length}{" "}
            rujukan bukti)
          </span>
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={downloading}
            className="editorial-btn-secondary text-xs py-2 px-3"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{downloading ? "Memproses..." : "Unduh Kartu PNG"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

