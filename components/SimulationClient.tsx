"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RotateCcw,
  ShieldAlert,
  XCircle
} from "lucide-react";
import {
  CATEGORY_META,
  CATEGORY_STATUSES,
  CategoryStatus
} from "@/lib/types";
import { StatusStamp } from "./StatusStamp";
import { useToast } from "./ToastProvider";

interface QuizCase {
  id: number;
  report_code: string;
  platform: string;
  source_account: string | null;
  source_url: string | null;
  claim_title: string;
  claim_text: string;
  risk_score: number;
  forensic_hints: Array<{
    type: string;
    label: string;
    detail: string;
  }>;
  answer_category: CategoryStatus;
  verification_summary: string | null;
  evidence_links: string[];
  updated_at: string;
}

interface AnswerLog {
  report_code: string;
  claim_title: string;
  picked: CategoryStatus;
  correct: CategoryStatus;
  isRight: boolean;
}

export function SimulationClient() {
  const { pushToast } = useToast();
  const [cases, setCases] = useState<QuizCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [picked, setPicked] = useState<CategoryStatus | null>(null);
  const [logs, setLogs] = useState<AnswerLog[]>([]);
  const [finished, setFinished] = useState(false);

  const loadQuiz = useCallback(async () => {
    setLoading(true);
    setCurrentIndex(0);
    setPicked(null);
    setLogs([]);
    setFinished(false);
    try {
      const res = await fetch("/api/quiz");
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Gagal memuat studi kasus simulasi.", "error");
        return;
      }
      setCases((json.cases || []) as QuizCase[]);
    } catch {
      pushToast("Koneksi terputus saat memuat simulasi.", "error");
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadQuiz();
  }, [loadQuiz]);

  const currentCase = cases[currentIndex];

  const handleSelectAnswer = (choice: CategoryStatus) => {
    if (!currentCase || picked !== null) return;
    setPicked(choice);
    const isRight = choice === currentCase.answer_category;
    setLogs((prev) => [
      ...prev,
      {
        report_code: currentCase.report_code,
        claim_title: currentCase.claim_title,
        picked: choice,
        correct: currentCase.answer_category,
        isRight
      }
    ]);
  };

  const handleNext = () => {
    if (currentIndex + 1 >= cases.length) {
      setFinished(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
      setPicked(null);
    }
  };

  const correctCount = logs.filter((l) => l.isRight).length;
  const percentage =
    cases.length > 0 ? Math.round((correctCount / cases.length) * 100) : 0;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <header className="space-y-2 border-b-2 border-ink pb-6">
        <p className="font-mono text-xs uppercase tracking-widest text-editorial font-semibold">
          Latihan Literasi Digital Publik
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
          Simulasi Tebak Fakta vs Manipulasi
        </h1>
        <p className="text-sm sm:text-base text-graphite leading-relaxed">
          Uji kejelian Anda membaca 5 studi kasus nyata dari arsip terverifikasi
          TilikFakta. Baca narasi klaim dan petunjuk forensiknya, pilih satu dari
          6 kategori cek fakta, lalu lihat pembahasan resmi beserta bukti
          pembandingnya.
        </p>
      </header>

      {loading ? (
        <div className="editorial-card p-12 flex flex-col items-center justify-center gap-3 text-graphite">
          <Loader2 className="w-6 h-6 animate-spin text-editorial" aria-hidden="true" />
          <p className="font-mono text-xs uppercase tracking-wider">
            Menyiapkan 5 studi kasus acak dari repository...
          </p>
        </div>
      ) : cases.length === 0 ? (
        <div className="editorial-card p-10 text-center space-y-3">
          <p className="font-serif text-lg font-semibold text-ink">
            Belum cukup arsip terpublikasi untuk menjalankan simulasi.
          </p>
          <button
            type="button"
            onClick={loadQuiz}
            className="editorial-btn-secondary"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>
      ) : finished ? (
        <section className="editorial-card border-t-4 border-t-editorial p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-rule">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-editorial font-semibold">
                Rekap Skor Literasi Digital
              </p>
              <h2 className="font-serif text-3xl font-bold text-ink mt-1">
                {correctCount} dari {cases.length} Jawaban Tepat ({percentage}%)
              </h2>
            </div>
            <button
              type="button"
              onClick={loadQuiz}
              className="editorial-btn-primary"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Main Lagi (Paket Acak Baru)</span>
            </button>
          </div>

          <p className="text-sm text-graphite leading-relaxed">
            {percentage >= 80
              ? "Ketelitian analisis Anda sangat kuat. Anda mampu membedakan fakta terkonfirmasi, perubahan konteks, satire, dan manipulasi berdasarkan bukti sumber."
              : percentage >= 50
              ? "Cukup baik. Perhatikan kembali perbedaan antara konteks keliru, informasi menyesatkan, dan manipulasi murni pada rincian di bawah."
              : "Latihan ini membantu mengenali pola rekayasa umum seperti pemendek URL, pencatutan nama instansi, dan pesan berantai tanpa rujukan primer."}
          </p>

          <div className="space-y-3">
            <h3 className="font-mono text-xs uppercase tracking-wider font-semibold text-ink">
              Ringkasan Jawaban Per Kasus
            </h3>
            <ul className="space-y-2.5">
              {logs.map((entry, idx) => (
                <li
                  key={entry.report_code + "-" + idx}
                  className="p-4 bg-newsprint border border-rule flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-mono">
                      {entry.isRight ? (
                        <CheckCircle2
                          className="w-4 h-4 text-[#0F5132]"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle
                          className="w-4 h-4 text-[#991B1B]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-semibold text-ink">
                        Kasus #{idx + 1} ({entry.report_code})
                      </span>
                    </div>
                    <p className="text-sm font-medium text-ink">
                      {entry.claim_title}
                    </p>
                    <p className="text-xs font-mono text-graphite">
                      Pilihan Anda: {CATEGORY_META[entry.picked].shortLabel} |
                      Status Resmi: {CATEGORY_META[entry.correct].shortLabel}
                    </p>
                  </div>
                  <Link
                    href={"/laporan/" + entry.report_code}
                    className="inline-flex items-center gap-1 text-xs font-mono text-editorial hover:underline shrink-0"
                  >
                    <span>Lihat Arsip</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : (
        currentCase && (
          <section className="space-y-6">
            {/* Progress Bar */}
            <div className="flex items-center justify-between gap-4 font-mono text-xs text-graphite">
              <span>
                Studi Kasus{" "}
                <strong className="text-ink">
                  {currentIndex + 1} / {cases.length}
                </strong>
              </span>
              <span>
                Skor sementara: <strong className="text-ink">{correctCount}</strong>
              </span>
            </div>
            <div className="w-full h-1.5 bg-rule overflow-hidden">
              <div
                className="h-full bg-editorial transition-all duration-300"
                style={{
                  width:
                    Math.round(((currentIndex + 1) / cases.length) * 100) + "%"
                }}
              />
            </div>

            {/* Case Presentation */}
            <article className="editorial-card border-t-4 border-t-ink p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-rule font-mono text-xs text-graphite">
                <span>Platform Asal: {currentCase.platform}</span>
                <span>
                  Akun Sumber:{" "}
                  {currentCase.source_account || "Tidak dicantumkan"}
                </span>
              </div>

              <div className="space-y-2">
                <h2 className="font-serif text-2xl font-bold text-ink leading-snug">
                  {currentCase.claim_title}
                </h2>
                <blockquote className="p-4 bg-newsprint border-l-4 border-l-editorial text-sm sm:text-base text-ink leading-relaxed">
                  {currentCase.claim_text}
                </blockquote>
              </div>

              {currentCase.source_url && (
                <p className="text-xs font-mono text-graphite break-all">
                  URL terlampir pada klaim: {currentCase.source_url}
                </p>
              )}

              {/* Forensic Clues (without revealing answer status) */}
              <div className="p-4 bg-newsprint/80 border border-rule space-y-2">
                <p className="font-mono text-xs uppercase tracking-wider font-semibold text-ink">
                  Petunjuk Indikator Forensik Awal (Skor Indikasi:{" "}
                  {currentCase.risk_score}/100)
                </p>
                {currentCase.forensic_hints.length === 0 ? (
                  <p className="text-xs text-graphite">
                    Tidak ditemukan kata pemicu urgensi, pemendek URL, maupun
                    domain tiruan pada teks klaim ini.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {currentCase.forensic_hints.map((hint, idx) => (
                      <li
                        key={hint.type + "-" + idx}
                        className="text-xs text-ink flex items-start gap-2"
                      >
                        <ShieldAlert
                          className="w-3.5 h-3.5 text-[#92400E] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          <strong>{hint.label}:</strong> {hint.detail}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* 6 Category Answer Choices */}
              <div className="space-y-3 pt-2">
                <p className="font-mono text-xs uppercase tracking-wider font-semibold text-ink">
                  Menurut Anda, apa status verifikasi klaim ini?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {CATEGORY_STATUSES.map((cat) => {
                    const meta = CATEGORY_META[cat];
                    const isSelected = picked === cat;
                    const isAnswer = currentCase.answer_category === cat;

                    let stateClass =
                      "bg-paper border-rule text-ink hover:border-editorial";
                    if (picked !== null) {
                      if (isAnswer) {
                        stateClass =
                          "bg-[#E8F5EE] border-[#0F5132] text-[#0F5132] border-2";
                      } else if (isSelected && !isAnswer) {
                        stateClass =
                          "bg-[#FEE2E2] border-[#991B1B] text-[#991B1B] border-2";
                      } else {
                        stateClass = "bg-newsprint/50 border-rule text-graphite opacity-60";
                      }
                    }

                    return (
                      <button
                        key={cat}
                        type="button"
                        disabled={picked !== null}
                        onClick={() => handleSelectAnswer(cat)}
                        className={
                          "p-3.5 text-left border transition-colors space-y-1 " +
                          stateClass
                        }
                      >
                        <p className="font-mono text-xs font-bold uppercase tracking-wider">
                          {meta.shortLabel}
                        </p>
                        <p className="text-[11px] leading-snug opacity-85">
                          {meta.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Immediate Explanation after picking */}
              {picked !== null && (
                <div
                  aria-live="polite"
                  className={
                    "p-5 border-2 space-y-4 " +
                    (picked === currentCase.answer_category
                      ? "bg-[#E8F5EE]/50 border-[#0F5132]"
                      : "bg-[#FEF3C7]/50 border-[#92400E]")
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {picked === currentCase.answer_category ? (
                        <CheckCircle2
                          className="w-5 h-5 text-[#0F5132]"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle
                          className="w-5 h-5 text-[#991B1B]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-serif text-lg font-bold text-ink">
                        {picked === currentCase.answer_category
                          ? "Tebakan Anda tepat."
                          : "Belum tepat. Status resmi klaim ini adalah " +
                            CATEGORY_META[currentCase.answer_category].label +
                            "."}
                      </span>
                    </div>
                    <StatusStamp status={currentCase.answer_category} size="md" />
                  </div>

                  <p className="text-sm text-ink leading-relaxed">
                    {currentCase.verification_summary ||
                      CATEGORY_META[currentCase.answer_category].description}
                  </p>

                  {currentCase.evidence_links.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-mono text-[11px] uppercase tracking-wider font-semibold text-ink">
                        Bukti Pembanding Resmi
                      </p>
                      <ul className="space-y-1">
                        {currentCase.evidence_links.map((link) => (
                          <li key={link}>
                            <a
                              href={link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-mono text-editorial hover:underline break-all"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{link}</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href={"/laporan/" + currentCase.report_code}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-xs font-mono text-editorial hover:underline"
                    >
                      <span>Buka arsip {currentCase.report_code}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>

                    <button
                      type="button"
                      onClick={handleNext}
                      className="editorial-btn-primary"
                    >
                      <span>
                        {currentIndex + 1 >= cases.length
                          ? "Lihat Rekap Skor"
                          : "Kasus Berikutnya"}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </article>
          </section>
        )
      )}
    </div>
  );
}

