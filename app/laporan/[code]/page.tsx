import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  ShieldAlert,
  ShieldCheck
} from "lucide-react";
import { EditorialCard } from "@/components/EditorialCard";
import { PublicShell } from "@/components/PublicShell";
import { ReportInteractions } from "@/components/ReportInteractions";
import { StatusStamp } from "@/components/StatusStamp";
import {
  getPublicSiteUrl,
  getPublishedReportByCode
} from "@/lib/repository-service";
import { CATEGORY_META, formatJakartaDateTime } from "@/lib/types";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({
  params
}: PageProps): Promise<Metadata> {
  const { code } = await params;
  const report = await getPublishedReportByCode(code);
  const siteUrl = getPublicSiteUrl();

  if (!report) {
    return {
      title: "Laporan Tidak Ditemukan",
      description: "Arsip verifikasi dengan kode tersebut tidak tersedia."
    };
  }

  const meta = CATEGORY_META[report.category_status];
  const ogTitle = "[" + meta.shortLabel + "] " + report.claim_title;
  const description =
    report.verification_summary ||
    "Hasil verifikasi redaksi TilikFakta untuk laporan " + report.report_code + ".";
  const canonicalUrl = siteUrl + "/laporan/" + report.report_code;

  return {
    title: ogTitle,
    description,
    alternates: {
      canonical: canonicalUrl
    },
    openGraph: {
      title: ogTitle,
      description,
      url: canonicalUrl,
      type: "article",
      siteName: "TilikFakta",
      locale: "id_ID",
      publishedTime: report.created_at,
      modifiedTime: report.updated_at
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description
    }
  };
}

export default async function StandaloneReportPage({ params }: PageProps) {
  const { code } = await params;
  const report = await getPublishedReportByCode(code);

  if (!report) {
    notFound();
  }

  const meta = CATEGORY_META[report.category_status];
  const siteUrl = getPublicSiteUrl();

  return (
    <PublicShell>
      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div>
          <Link
            href="/#arsip"
            className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-graphite hover:text-editorial"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kembali ke Katalog Arsip</span>
          </Link>
        </div>

        {/* Masthead Header of Standalone Report */}
        <header className="editorial-card border-t-4 border-t-editorial p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-graphite">
              <span className="px-2 py-0.5 bg-newsprint border border-rule font-semibold text-ink">
                {report.report_code}
              </span>
              <span>Platform: {report.platform}</span>
              <span>&middot;</span>
              <span>{report.check_count} pengecekan publik</span>
            </div>
            <StatusStamp status={report.category_status} size="lg" />
          </div>

          <h1 className="font-serif text-2xl sm:text-4xl font-bold text-ink leading-tight">
            {report.claim_title}
          </h1>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-graphite pt-2 border-t border-rule">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Diverifikasi: {formatJakartaDateTime(report.updated_at)}</span>
            </span>
            <span>Skor Indikator Awal: {report.risk_score}/100</span>
          </div>
        </header>

        {/* Verification Verdict Summary */}
        <section className="editorial-card p-6 space-y-3">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider font-semibold text-editorial">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Ringkasan Verifikasi Redaksi ({meta.label})</span>
          </div>
          <p className="text-base text-ink leading-relaxed">
            {report.verification_summary || meta.description}
          </p>
          <p className="text-xs text-graphite border-t border-rule pt-3">
            Catatan kepatuhan UU ITE Pasal 27A: Laporan ini menilai isi klaim
            berdasarkan bukti dokumen pembanding yang tersedia dan tidak
            menjatuhkan vonis personal terhadap pengunggah.
          </p>
        </section>

        {/* Full Claim & Source Metadata */}
        <section className="editorial-card p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-ink border-b border-rule pb-2">
            Isi Klaim yang Diperiksa
          </h2>
          <blockquote className="p-4 bg-newsprint border-l-4 border-l-ink text-sm sm:text-base text-ink leading-relaxed whitespace-pre-line">
            {report.claim_text}
          </blockquote>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono pt-2">
            <div className="p-3 bg-newsprint border border-rule">
              <dt className="text-graphite uppercase">Akun / Sumber Pengunggah</dt>
              <dd className="text-ink font-medium mt-1 break-words">
                {report.source_account || "Tidak dicantumkan"}
              </dd>
            </div>
            <div className="p-3 bg-newsprint border border-rule">
              <dt className="text-graphite uppercase">URL Postingan Asal</dt>
              <dd className="text-ink font-medium mt-1 break-all">
                {report.source_url || "Tidak dicantumkan"}
              </dd>
            </div>
          </dl>
        </section>

        {/* Forensic Detection Findings */}
        <section className="editorial-card p-6 space-y-3">
          <h2 className="font-serif text-xl font-semibold text-ink border-b border-rule pb-2">
            Hasil Deteksi Forensik Teks, URL &amp; Akun
          </h2>
          {report.detected_triggers.length === 0 ? (
            <p className="text-sm text-graphite">
              Tidak ditemukan pola kata pemicu urgensi, pemendek URL, indikasi
              typosquatting domain, maupun akun tiruan pada klaim ini.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {report.detected_triggers.map((trig, idx) => (
                <li
                  key={trig.type + "-" + idx}
                  className="p-3.5 bg-newsprint border border-rule text-sm space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-ink inline-flex items-center gap-1.5">
                      <ShieldAlert
                        className="w-4 h-4 text-[#991B1B]"
                        aria-hidden="true"
                      />
                      <span>{trig.label}</span>
                    </span>
                    <span className="font-mono text-xs px-2 py-0.5 bg-paper border border-rule text-graphite">
                      +{trig.weight} bobot
                    </span>
                  </div>
                  <p className="text-xs text-graphite leading-relaxed">
                    {trig.detail}
                  </p>
                  {trig.officialReferenceUrl && (
                    <a
                      href={trig.officialReferenceUrl}
                      target={
                        trig.officialReferenceUrl.startsWith("http")
                          ? "_blank"
                          : undefined
                      }
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-mono text-editorial hover:underline"
                    >
                      <span>
                        Kanal resmi:{" "}
                        {trig.officialHandle || trig.officialReferenceUrl}
                      </span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Comparison Evidence Links */}
        <section className="editorial-card p-6 space-y-3">
          <h2 className="font-serif text-xl font-semibold text-ink border-b border-rule pb-2">
            Sumber Bukti Pembanding ({report.evidence_links.length})
          </h2>
          <ol className="list-decimal list-inside space-y-2.5">
            {report.evidence_links.map((link) => (
              <li key={link} className="text-sm font-mono text-ink break-all">
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-editorial hover:underline"
                >
                  <span>{link}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ol>
        </section>

        {/* Shareable Editorial Card */}
        <section className="space-y-3">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Kartu Ringkasan Cek Fakta Siap Bagikan
          </h2>
          <EditorialCard report={report} />
        </section>

        {/* Embed, Broken Link Flag, Right of Reply */}
        <section className="editorial-card p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-ink border-b border-rule pb-2">
            Sematkan, Lapor Tautan Mati &amp; Hak Jawab
          </h2>
          <ReportInteractions report={report} siteUrl={siteUrl} />
        </section>
      </article>
    </PublicShell>
  );
}

