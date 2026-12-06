"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  Eye,
  FileImage,
  FileJson,
  Info,
  Loader2,
  RefreshCw,
  Rss,
  Search,
  ShieldAlert,
  ShieldCheck,
  X
} from "lucide-react";
import { PublicTransparencyStats } from "@/lib/repository-service";
import {
  CATEGORY_META,
  CATEGORY_STATUSES,
  CategoryStatus,
  DetectedTrigger,
  PLATFORMS,
  PlatformType,
  RepositoryRecord,
  formatJakartaDateTime
} from "@/lib/types";
import { EditorialCard } from "./EditorialCard";
import { ReportInteractions } from "./ReportInteractions";
import { StatusStamp } from "./StatusStamp";
import { useToast } from "./ToastProvider";

interface HomePortalClientProps {
  initialStats: PublicTransparencyStats;
  initialArchive: RepositoryRecord[];
  initialTotal: number;
}

interface CheckResponsePayload {
  match_type:
    | "REPOSITORY_VERIFIED_MATCH"
    | "FALSE_CONTEXT_INDICATION"
    | "PRE_SCREENING_QUEUED";
  message: string;
  repository?: RepositoryRecord;
  related_verified_report?: RepositoryRecord;
  queued_report?: RepositoryRecord;
  analysis: {
    normalized_fingerprint: string;
    risk_score: number;
    triggers: DetectedTrigger[];
  };
}

export function HomePortalClient({
  initialStats,
  initialArchive,
  initialTotal
}: HomePortalClientProps) {
  const { pushToast } = useToast();

  // Transparency strip stats
  const [stats, setStats] = useState<PublicTransparencyStats>(initialStats);

  // Quick Validator form state
  const [platform, setPlatform] = useState<PlatformType>("WhatsApp");
  const [sourceAccount, setSourceAccount] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [claimTitle, setClaimTitle] = useState("");
  const [claimText, setClaimText] = useState("");
  const [submittingCheck, setSubmittingCheck] = useState(false);
  const [checkResult, setCheckResult] = useState<CheckResponsePayload | null>(
    null
  );

  // Ephemeral OCR state (never saved to disk/Blob/DB)
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ephemeralSummary, setEphemeralSummary] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Archive catalog state (server-side search, filter, pagination)
  const [archiveItems, setArchiveItems] =
    useState<RepositoryRecord[]>(initialArchive);
  const [archiveTotal, setArchiveTotal] = useState<number>(initialTotal);
  const [archiveOffset, setArchiveOffset] = useState<number>(
    initialArchive.length
  );
  const [archiveHasMore, setArchiveHasMore] = useState<boolean>(
    initialArchive.length < initialTotal
  );
  const [archiveLoading, setArchiveLoading] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedPlatform, setSelectedPlatform] = useState<string>("ALL");

  // Detail modal state
  const [activeReport, setActiveReport] = useState<RepositoryRecord | null>(
    null
  );

  const refreshStats = useCallback(async () => {
    try {
      const res = await fetch("/api/stats");
      if (res.ok) {
        const data = (await res.json()) as PublicTransparencyStats;
        setStats(data);
      }
    } catch {
      // Keep existing stats silently
    }
  }, []);

  // Sync archive if server props refresh (e.g. after returning from /admin)
  useEffect(() => {
    if (
      selectedCategory === "ALL" &&
      selectedPlatform === "ALL" &&
      !searchQuery.trim()
    ) {
      setArchiveItems(initialArchive);
      setArchiveTotal(initialTotal);
      setArchiveOffset(initialArchive.length);
      setArchiveHasMore(initialArchive.length < initialTotal);
    }
  }, [initialArchive, initialTotal, selectedCategory, selectedPlatform, searchQuery]);

  const fetchArchive = useCallback(
    async (opts: {
      q: string;
      category: string;
      platform: string;
      offset: number;
      append: boolean;
    }) => {
      if (opts.append) {
        setLoadingMore(true);
      } else {
        setArchiveLoading(true);
      }
      try {
        const params = new URLSearchParams({
          limit: "10",
          offset: String(opts.offset),
          q: opts.q,
          category: opts.category,
          platform: opts.platform
        });
        const res = await fetch("/api/archive?" + params.toString(), {
          cache: "no-store"
        });
        const json = await res.json();
        if (!res.ok) {
          pushToast(json.error || "Gagal memuat arsip cek fakta.", "error");
          return;
        }
        const incoming = (json.items || []) as RepositoryRecord[];
        setArchiveItems((prev) =>
          opts.append ? [...prev, ...incoming] : incoming
        );
        setArchiveTotal(Number(json.total ?? incoming.length));
        setArchiveOffset(opts.offset + incoming.length);
        setArchiveHasMore(Boolean(json.has_more));
      } catch {
        pushToast("Koneksi terputus saat memuat arsip.", "error");
      } finally {
        setArchiveLoading(false);
        setLoadingMore(false);
      }
    },
    [pushToast]
  );

  const isFirstFilterRender = useRef(true);
  useEffect(() => {
    if (isFirstFilterRender.current) {
      isFirstFilterRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      fetchArchive({
        q: searchQuery.trim(),
        category: selectedCategory,
        platform: selectedPlatform,
        offset: 0,
        append: false
      });
    }, 280);
    return () => clearTimeout(timer);
  }, [searchQuery, selectedCategory, selectedPlatform, fetchArchive]);

  // Ephemeral hybrid OCR: tries ephemeral RAM AI OCR (/api/ocr), falls back to enhanced client Tesseract.js
  const handleEphemeralScreenshot = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      pushToast("Hanya file gambar (PNG, JPG, WEBP) yang didukung.", "error");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      pushToast("Ukuran gambar maksimal 5 MB untuk pemrosesan sementara.", "error");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setOcrLoading(true);
    setOcrProgress(8);
    setEphemeralSummary(null);

    let objectUrl: string | null = null;
    let colorCanvas: HTMLCanvasElement | null = null;
    let ocrCanvas: HTMLCanvasElement | null = null;
    let worker: {
      setParameters: (params: Record<string, string>) => Promise<unknown>;
      recognize: (img: HTMLCanvasElement | Blob) => Promise<{
        data: {
          text: string;
          lines?: Array<{
            text: string;
            confidence: number;
            words?: Array<{ text: string; confidence: number }>;
          }>;
        };
      }>;
      terminate: () => Promise<unknown>;
    } | null = null;

    try {
      const arrayBuffer = await file.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", arrayBuffer);
      const hashHex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 16);

      // Decode image into ephemeral in-memory canvas
      objectUrl = URL.createObjectURL(file);
      const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Gambar tidak dapat didekode."));
        img.src = objectUrl as string;
      });

      const rawMax = Math.max(imgEl.width || 1, imgEl.height || 1);
      const targetScale =
        rawMax < 1100 ? Math.min(2, 1300 / rawMax) : Math.min(1, 1600 / rawMax);
      const targetW = Math.max(1, Math.round(imgEl.width * targetScale));
      const targetH = Math.max(1, Math.round(imgEl.height * targetScale));

      colorCanvas = document.createElement("canvas");
      colorCanvas.width = targetW;
      colorCanvas.height = targetH;
      const colorCtx = colorCanvas.getContext("2d");
      if (colorCtx) {
        colorCtx.imageSmoothingEnabled = true;
        colorCtx.imageSmoothingQuality = "high";
        colorCtx.fillStyle = "#FFFFFF";
        colorCtx.fillRect(0, 0, targetW, targetH);
        colorCtx.drawImage(imgEl, 0, 0, targetW, targetH);
      }

      // Immediately release browser objectUrl
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;

      // 1. Try Hybrid Ephemeral AI OCR (/api/ocr - RAM only, zero storage)
      setOcrProgress(25);
      const compressedBlob = await new Promise<Blob | null>((resolve) =>
        colorCanvas?.toBlob((b) => resolve(b), "image/jpeg", 0.9)
      );

      if (compressedBlob) {
        try {
          const fd = new FormData();
          fd.append("image", compressedBlob, "ephemeral.jpg");
          const ocrRes = await fetch("/api/ocr", {
            method: "POST",
            body: fd
          });
          if (ocrRes.ok) {
            const ocrJson = (await ocrRes.json()) as {
              available?: boolean;
              suggested_title?: string;
              extracted_text?: string;
            };
            if (ocrJson.available && ocrJson.extracted_text) {
              const extracted = ocrJson.extracted_text.trim();
              setClaimText((prev) =>
                prev.trim() ? prev.trim() + "\n\n" + extracted : extracted
              );
              if (
                !claimTitle.trim() &&
                ocrJson.suggested_title &&
                ocrJson.suggested_title.trim().length >= 6
              ) {
                setClaimTitle(ocrJson.suggested_title.trim().slice(0, 180));
              }
              setEphemeralSummary(
                "Teks diekstrak presisi via AI OCR Ephemeral (" +
                  extracted.length +
                  " karakter, jejak memori #" +
                  hashHex +
                  "). Gambar langsung dibuang dari memori tanpa disimpan."
              );
              pushToast(
                "Teks gambar berhasil dibaca dan data gambar langsung dibuang dari memori.",
                "success"
              );
              return;
            }
          }
        } catch {
          // Silently fall back to local browser Tesseract.js
        }
      }

      // 2. Enhanced Client-Side Tesseract.js Fallback (Grayscale + Contrast + Auto-Invert + Confidence Filter)
      setOcrProgress(35);
      ocrCanvas = document.createElement("canvas");
      ocrCanvas.width = targetW;
      ocrCanvas.height = targetH;
      const ocrCtx = ocrCanvas.getContext("2d");
      if (ocrCtx && colorCanvas) {
        ocrCtx.drawImage(colorCanvas, 0, 0);
        const imageData = ocrCtx.getImageData(0, 0, targetW, targetH);
        const data = imageData.data;

        // Calculate average luminance to detect dark-background posters
        let totalLum = 0;
        const pixelCount = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          totalLum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        }
        const avgLum = pixelCount > 0 ? totalLum / pixelCount : 200;
        const invertDarkBg = avgLum < 115;

        // Grayscale + contrast boost
        const contrastFactor = 1.45;
        for (let i = 0; i < data.length; i += 4) {
          let lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          if (invertDarkBg) lum = 255 - lum;
          lum = (lum - 128) * contrastFactor + 128;
          const clamped = Math.max(0, Math.min(255, Math.round(lum)));
          data[i] = clamped;
          data[i + 1] = clamped;
          data[i + 2] = clamped;
        }
        ocrCtx.putImageData(imageData, 0, 0);
      }

      const Tesseract = await import("tesseract.js");
      const workerOptions = {
        logger: (m: { progress?: number }) => {
          if (typeof m.progress === "number") {
            setOcrProgress(
              Math.max(35, Math.min(98, Math.round(35 + m.progress * 63)))
            );
          }
        }
      };

      try {
        worker = await Tesseract.createWorker("ind+eng", 1, workerOptions);
      } catch {
        worker = await Tesseract.createWorker("eng", 1, workerOptions);
      }

      await worker.setParameters({
        tessedit_pageseg_mode: "11", // SPARSE_TEXT for social media screenshots/posters
        preserve_interword_spaces: "1"
      });

      const result = await worker.recognize(ocrCanvas);

      // Filter noisy symbols and low-confidence fragments
      const cleanLines: Array<{ text: string; confidence: number }> = [];
      if (Array.isArray(result.data.lines) && result.data.lines.length > 0) {
        for (const line of result.data.lines) {
          const validWords = (line.words || [])
            .filter((w) => {
              const t = w.text.trim();
              if (!t || w.confidence < 52) return false;
              const alphaNum = t.replace(/[^a-zA-Z0-9]/g, "");
              if (alphaNum.length === 0) return false;
              if (alphaNum.length === 1 && !/^[0-9]$/.test(alphaNum)) return false;
              return true;
            })
            .map((w) => w.text.trim());

          const joined = validWords.join(" ").replace(/\s+/g, " ").trim();
          const lettersOnly = joined.replace(/[^a-zA-Z0-9]/g, "");
          if (joined.length >= 3 && lettersOnly.length >= 3) {
            cleanLines.push({ text: joined, confidence: line.confidence });
          }
        }
      }

      const extracted =
        cleanLines.length > 0
          ? cleanLines.map((l) => l.text).join("\n")
          : (result.data.text || "")
              .split("\n")
              .map((l) => l.replace(/[|{}[\]=~`<>]+/g, " ").replace(/\s+/g, " ").trim())
              .filter((l) => l.replace(/[^a-zA-Z0-9]/g, "").length >= 4)
              .join("\n")
              .trim();

      if (extracted.length > 0) {
        setClaimText((prev) =>
          prev.trim() ? prev.trim() + "\n\n" + extracted : extracted
        );
        // Only auto-fill title when top line has high confidence and looks complete
        const topLine = cleanLines[0];
        if (
          !claimTitle.trim() &&
          topLine &&
          topLine.confidence >= 72 &&
          topLine.text.length >= 12
        ) {
          setClaimTitle(topLine.text.slice(0, 140));
        }
        setEphemeralSummary(
          "Teks diekstrak via OCR browser (" +
            extracted.length +
            " karakter, jejak memori #" +
            hashHex +
            "). Periksa ulang ejaan bila gambar berupa poster berwarna. Data gambar sudah dibuang dari memori."
        );
        pushToast(
          "Teks tangkapan layar dibaca (mode browser) dan gambar langsung dibuang dari memori.",
          "success"
        );
      } else {
        setEphemeralSummary(
          "Teks pada gambar tidak terbaca jelas (#" +
            hashHex +
            "). Data gambar sudah dibuang dari memori; silakan ketik isi klaim secara manual."
        );
        pushToast(
          "Teks pada gambar tidak terbaca jelas. Silakan isi teks klaim manual.",
          "info"
        );
      }
    } catch {
      setEphemeralSummary(
        "OCR otomatis gagal membaca gambar ini. Data gambar tetap langsung dibuang dari memori; silakan tempel teks klaim secara manual."
      );
      pushToast(
        "Gagal menjalankan pembaca teks otomatis. Silakan tempel teks klaim manual.",
        "error"
      );
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch {
          // Ignore worker cleanup error
        }
      }
      if (colorCanvas) {
        colorCanvas.width = 0;
        colorCanvas.height = 0;
        colorCanvas = null;
      }
      if (ocrCanvas) {
        ocrCanvas.width = 0;
        ocrCanvas.height = 0;
        ocrCanvas = null;
      }
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setOcrLoading(false);
      setOcrProgress(0);
    }
  };

  const handleSubmitCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingCheck(true);
    setCheckResult(null);

    try {
      const payload = {
        platform,
        source_account: sourceAccount.trim(),
        source_url: sourceUrl.trim(),
        claim_title: claimTitle.trim(),
        claim_text: claimText.trim()
      };

      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Periksa kembali isian formulir Anda.", "error");
        return;
      }

      const result = json as CheckResponsePayload;
      setCheckResult(result);

      if (result.match_type === "REPOSITORY_VERIFIED_MATCH") {
        pushToast(
          "Kecocokan arsip ditemukan: status verifikasi resmi ditampilkan.",
          "success"
        );
        // Optimistic update on local archive count if visible
        if (result.repository) {
          const matchedId = result.repository.id;
          setArchiveItems((prev) =>
            prev.map((item) =>
              item.id === matchedId
                ? { ...item, check_count: item.check_count + 1 }
                : item
            )
          );
        }
      } else if (result.match_type === "FALSE_CONTEXT_INDICATION") {
        pushToast(
          "Indikasi konteks keliru terdeteksi dan diteruskan ke antrean moderasi.",
          "info"
        );
      } else {
        pushToast(
          "Pre-screening selesai. Klaim dicatat ke antrean verifikasi redaksi.",
          "success"
        );
      }
    } catch {
      pushToast("Terjadi gangguan koneksi saat memeriksa klaim.", "error");
    } finally {
      setSubmittingCheck(false);
    }
  };

  const applySamplePreset = (preset: "verified" | "phishing") => {
    if (preset === "verified") {
      setPlatform("Instagram");
      setSourceAccount("@bank_indonesia");
      setSourceUrl(
        "https://www.bi.go.id/id/publikasi/ruang-media/news-release/default.aspx"
      );
      setClaimTitle(
        "Layanan penukaran uang pecahan baru melalui aplikasi PINTAR Bank Indonesia bebas biaya administrasi"
      );
      setClaimText(
        "Bank Indonesia membuka layanan penukaran uang rupiah layak edar melalui laman pintar.bi.go.id tanpa pungutan biaya administrasi di lokasi kas keliling resmi."
      );
    } else {
      setPlatform("WhatsApp");
      setSourceAccount("CS Kemkes Bantuan 2026");
      setSourceUrl("https://bit.ly/klaim-bansos-kesehatan");
      setClaimTitle(
        "Bantuan dana gratis Rp3 juta dari Kementerian Kesehatan langsung cair hari ini"
      );
      setClaimText(
        "INFO A1!! B4ntuan dana gr4tis dr Kemenkes langsung cair hari ini utk semua warga yg daftar pakai NIK. Klik tautan sekarang di https://kemkes-go-id.daftar-cepat.info sblm batas waktu hari ini habis, sebarkan ke semua grup!"
      );
    }
    setCheckResult(null);
  };

  const riskToneClass = (score: number): string => {
    if (score >= 70) return "text-[#991B1B] bg-[#FEE2E2] border-[#991B1B]";
    if (score >= 40) return "text-[#92400E] bg-[#FEF3C7] border-[#92400E]";
    return "text-[#0F5132] bg-[#E8F5EE] border-[#0F5132]";
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
      {/* 1. Pita Indikator Transparansi Redaksi */}
      <section
        aria-label="Pita indikator transparansi redaksi"
        className="editorial-card border-t-2 border-t-editorial"
      >
        <div className="px-4 py-2.5 border-b border-rule flex flex-wrap items-center justify-between gap-2 bg-newsprint/70">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 bg-editorial" aria-hidden="true" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-ink">
              Indikator Transparansi Redaksi TilikFakta
            </span>
            {stats.fallback_mode && (
              <span className="font-mono text-[10px] px-1.5 py-0.5 border border-[#92400E]/40 bg-[#FEF3C7] text-[#92400E]">
                Mode Pratinjau In-Memory
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono text-graphite">
            <span>Pembaruan: {stats.last_updated_wib}</span>
            <button
              type="button"
              onClick={refreshStats}
              aria-label="Segarkan statistik redaksi"
              className="inline-flex items-center gap-1 text-editorial hover:underline"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>Segarkan</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-rule">
          <div className="p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-graphite">
              Klaim Terverifikasi
            </p>
            <p className="font-mono text-2xl font-semibold text-ink mt-1">
              {stats.total_verified_claims}
            </p>
            <p className="text-xs text-graphite mt-0.5">
              Tercatat di repository publik
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-graphite">
              Akun &amp; Kanal Resmi
            </p>
            <p className="font-mono text-2xl font-semibold text-ink mt-1">
              {stats.total_official_accounts}
            </p>
            <p className="text-xs text-graphite mt-0.5">
              Rujukan instansi &amp; pers
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-graphite">
              Hak Jawab Ditindaklanjuti
            </p>
            <p className="font-mono text-2xl font-semibold text-ink mt-1">
              {stats.total_handled_replies}
            </p>
            <p className="text-xs text-graphite mt-0.5">
              Klarifikasi tuntas ditinjau
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-graphite">
              Sinkronisasi Feed
            </p>
            <div className="flex items-center gap-2 mt-2">
              <a
                href="/rss.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 border border-rule text-xs font-mono text-ink hover:border-editorial hover:text-editorial"
              >
                <Rss className="w-3 h-3" aria-hidden="true" />
                <span>RSS</span>
              </a>
              <a
                href="/api/feed.json"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 border border-rule text-xs font-mono text-ink hover:border-editorial hover:text-editorial"
              >
                <FileJson className="w-3 h-3" aria-hidden="true" />
                <span>JSON</span>
              </a>
            </div>
            <p className="text-xs text-graphite mt-1">
              Terbuka untuk mitra &amp; komunitas
            </p>
          </div>
        </div>
      </section>

      {/* 2. Asymmetric Editorial Grid: Validator Cek Cepat + Sidebar Briefing */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-2 border-b border-rule pb-5">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-editorial font-semibold">
              Meja Pemeriksaan Klaim Publik
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-ink leading-tight">
              Periksa klaim media sosial sebelum ikut membagikan.
            </h1>
            <p className="text-sm sm:text-base text-graphite max-w-2xl leading-relaxed">
              Tempel narasi pesan berantai, tautan unggahan, atau nama akun.
              Sistem mencocokkan klaim terhadap arsip terverifikasi lebih dulu,
              lalu memeriksa pola bahasa, pemendek URL, kemiripan domain, dan
              direktori akun resmi.
            </p>
          </div>

          <form
            onSubmit={handleSubmitCheck}
            className="editorial-card p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-rule">
              <h2 className="font-serif text-xl font-semibold text-ink">
                Validator Cek Cepat
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-graphite font-mono">Contoh uji:</span>
                <button
                  type="button"
                  onClick={() => applySamplePreset("verified")}
                  className="px-2 py-1 border border-rule font-mono text-[11px] text-[#0F5132] bg-[#E8F5EE] hover:border-[#0F5132]"
                >
                  Klaim Terverifikasi
                </button>
                <button
                  type="button"
                  onClick={() => applySamplePreset("phishing")}
                  className="px-2 py-1 border border-rule font-mono text-[11px] text-[#991B1B] bg-[#FEE2E2] hover:border-[#991B1B]"
                >
                  Pesan Pemicu &amp; Domain Tiruan
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="check-platform"
                  className="block text-xs font-mono uppercase tracking-wider text-ink font-medium"
                >
                  Platform Sumber
                </label>
                <select
                  id="check-platform"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as PlatformType)}
                  className="editorial-input"
                  required
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="check-account"
                  className="block text-xs font-mono uppercase tracking-wider text-ink font-medium"
                >
                  Nama atau Handle Akun (Opsional)
                </label>
                <input
                  id="check-account"
                  type="text"
                  maxLength={120}
                  value={sourceAccount}
                  onChange={(e) => setSourceAccount(e.target.value)}
                  placeholder="Contoh: @kemenkes_ri atau Info Bansos 2026"
                  className="editorial-input"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="check-url"
                className="block text-xs font-mono uppercase tracking-wider text-ink font-medium"
              >
                URL Postingan / Tautan dalam Pesan (Opsional)
              </label>
              <input
                id="check-url"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://contoh-tautan.com/berita atau https://bit.ly/..."
                className="editorial-input font-mono text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="check-title"
                className="block text-xs font-mono uppercase tracking-wider text-ink font-medium"
              >
                Judul atau Ringkasan Klaim
              </label>
              <input
                id="check-title"
                type="text"
                required
                minLength={6}
                maxLength={255}
                value={claimTitle}
                onChange={(e) => setClaimTitle(e.target.value)}
                placeholder="Tuliskan inti klaim dalam satu kalimat singkat"
                className="editorial-input"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="check-text"
                  className="block text-xs font-mono uppercase tracking-wider text-ink font-medium"
                >
                  Teks Narasi Lengkap
                </label>
                <span className="text-[11px] font-mono text-graphite">
                  Normalisasi slang &amp; leetspeak aktif
                </span>
              </div>
              <textarea
                id="check-text"
                rows={4}
                required
                minLength={12}
                maxLength={5000}
                value={claimText}
                onChange={(e) => setClaimText(e.target.value)}
                placeholder="Salin pesan berantai, takarir unggahan, atau transkrip klaim yang ingin diperiksa..."
                className="editorial-input"
              />
            </div>

            {/* Ephemeral Screenshot OCR Box (Zero Storage) */}
            <div className="border border-dashed border-rule bg-newsprint/80 p-4 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider font-semibold text-ink">
                    <FileImage className="w-4 h-4 text-editorial" aria-hidden="true" />
                    <span>Unggah Tangkapan Layar Ephemeral (Baca Teks OCR)</span>
                  </div>
                  <p className="text-xs text-graphite leading-relaxed">
                    Gambar diproses sementara di memori browser Anda untuk
                    mengekstrak teks, lalu langsung dibuang tanpa disimpan ke
                    server atau database.
                  </p>
                </div>

                <label className="editorial-btn-secondary text-xs py-2 px-3 cursor-pointer shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleEphemeralScreenshot}
                    disabled={ocrLoading}
                    className="sr-only"
                  />
                  {ocrLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Membaca ({ocrProgress}%)</span>
                    </>
                  ) : (
                    <span>Pilih Gambar</span>
                  )}
                </label>
              </div>

              <div className="flex items-start gap-2 bg-[#FEF3C7] border border-[#92400E]/30 px-3 py-2 text-xs text-[#92400E]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Peringatan privasi (UU PDP No. 27 Tahun 2022): Sensor atau
                  tutup nomor telepon, NIK, wajah, dan identitas pribadi warga
                  sipil pada tangkapan layar sebelum mengunggah.
                </span>
              </div>

              {ephemeralSummary && (
                <p className="text-xs font-mono text-editorial bg-[#E8F5EE] border border-[#0F5132]/30 px-3 py-2">
                  {ephemeralSummary}
                </p>
              )}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-graphite leading-snug max-w-md">
                Pre-screening otomatis memberi indikasi awal bersifat edukatif
                pada isi klaim dan tidak memvonis pemilik akun. Status final
                hanya ditetapkan oleh verifikator redaksi.
              </p>
              <button
                type="submit"
                disabled={submittingCheck || ocrLoading}
                className="editorial-btn-primary shrink-0 px-6 py-3"
              >
                {submittingCheck ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Memeriksa...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" aria-hidden="true" />
                    <span>Periksa Klaim Sekarang</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Validator Result Panel */}
          {checkResult && (
            <div
              aria-live="polite"
              className="editorial-card border-l-4 border-l-editorial p-5 sm:p-6 space-y-4"
            >
              {checkResult.match_type === "REPOSITORY_VERIFIED_MATCH" &&
                checkResult.repository && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-rule">
                      <div className="space-y-0.5">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-editorial font-semibold">
                          Kecocokan Repository Terverifikasi
                        </span>
                        <p className="font-mono text-xs text-graphite">
                          Kode Arsip: {checkResult.repository.report_code} |
                          Dicek {checkResult.repository.check_count} kali
                        </p>
                      </div>
                      <StatusStamp
                        status={checkResult.repository.category_status}
                        size="lg"
                      />
                    </div>

                    <h3 className="font-serif text-xl font-bold text-ink">
                      {checkResult.repository.claim_title}
                    </h3>

                    <p className="text-sm text-ink leading-relaxed bg-newsprint p-4 border border-rule">
                      {checkResult.repository.verification_summary}
                    </p>

                    {checkResult.repository.evidence_links.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="font-mono text-xs uppercase tracking-wider font-semibold text-ink">
                          Bukti Pembanding Resmi
                        </h4>
                        <ul className="space-y-1.5">
                          {checkResult.repository.evidence_links.map((link) => (
                            <li key={link}>
                              <a
                                href={link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-mono text-editorial hover:underline break-all"
                              >
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{link}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="pt-2 flex flex-wrap gap-2">
                      <Link
                        href={"/laporan/" + checkResult.repository.report_code}
                        className="editorial-btn-primary text-xs py-2 px-3.5"
                      >
                        <span>Buka Halaman Laporan Mandiri</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveReport(checkResult.repository || null)
                        }
                        className="editorial-btn-secondary text-xs py-2 px-3.5"
                      >
                        <span>Kartu Ringkasan &amp; Kode Embed</span>
                      </button>
                    </div>
                  </>
                )}

              {checkResult.match_type === "FALSE_CONTEXT_INDICATION" && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-rule">
                    <div>
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[#92400E] font-semibold">
                        Indikasi Perubahan Konteks (Pre-Screening)
                      </span>
                      <p className="font-mono text-xs text-graphite">
                        Nomor Antrean:{" "}
                        {checkResult.queued_report?.report_code || "-"}
                      </p>
                    </div>
                    <StatusStamp status="KONTEKS_KELIRU" size="lg" />
                  </div>
                  <p className="text-sm text-ink leading-relaxed">
                    {checkResult.message}
                  </p>
                  {checkResult.related_verified_report && (
                    <div className="p-3.5 bg-[#FEF3C7]/60 border border-[#92400E]/30 space-y-1.5">
                      <p className="font-mono text-[11px] uppercase text-[#92400E] font-semibold">
                        Arsip Terverifikasi Terkait (
                        {checkResult.related_verified_report.report_code})
                      </p>
                      <p className="text-sm font-medium text-ink">
                        {checkResult.related_verified_report.claim_title}
                      </p>
                      <Link
                        href={
                          "/laporan/" +
                          checkResult.related_verified_report.report_code
                        }
                        className="inline-flex items-center gap-1 text-xs font-mono text-editorial hover:underline"
                      >
                        <span>Lihat perbandingan di laporan asli</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  )}
                </>
              )}

              {checkResult.match_type === "PRE_SCREENING_QUEUED" && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-rule">
                    <div>
                      <span className="font-mono text-[11px] uppercase tracking-wider text-graphite font-semibold">
                        Hasil Pre-Screening Otomatis (Non-Vonis)
                      </span>
                      <p className="font-mono text-xs text-ink mt-0.5">
                        Antrean Moderasi:{" "}
                        <strong>
                          {checkResult.queued_report?.report_code || "-"}
                        </strong>
                      </p>
                    </div>
                    <div
                      className={
                        "px-3 py-1.5 border font-mono text-sm font-semibold " +
                        riskToneClass(checkResult.analysis.risk_score)
                      }
                    >
                      Indikator Risiko: {checkResult.analysis.risk_score}/100
                    </div>
                  </div>

                  <p className="text-sm text-ink leading-relaxed">
                    {checkResult.message}
                  </p>

                  <div className="space-y-2">
                    <h4 className="font-mono text-xs uppercase tracking-wider font-semibold text-ink">
                      Temuan Forensik Teks, Tautan &amp; Akun (
                      {checkResult.analysis.triggers.length})
                    </h4>
                    {checkResult.analysis.triggers.length === 0 ? (
                      <p className="text-xs text-graphite bg-newsprint border border-rule p-3">
                        Tidak terdeteksi kata pemicu urgensi, pemendek URL,
                        indikasi domain tiruan, maupun akun tiruan pada
                        pemeriksaan awal. Klaim tetap masuk antrean untuk
                        triangulasi bukti oleh verifikator.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {checkResult.analysis.triggers.map((trig, idx) => (
                          <li
                            key={trig.type + "-" + idx}
                            className="p-3 bg-newsprint border border-rule text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-ink flex items-center gap-1.5">
                                <ShieldAlert
                                  className="w-3.5 h-3.5 text-[#991B1B]"
                                  aria-hidden="true"
                                />
                                <span>{trig.label}</span>
                              </span>
                              <span className="font-mono text-[11px] px-1.5 py-0.5 bg-paper border border-rule text-graphite">
                                +{trig.weight} bobot
                              </span>
                            </div>
                            <p className="text-graphite leading-relaxed">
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
                                className="inline-flex items-center gap-1 font-mono text-editorial hover:underline"
                              >
                                <span>
                                  Rujukan resmi:{" "}
                                  {trig.officialHandle ||
                                    trig.officialReferenceUrl}
                                </span>
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </a>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <p className="text-[11px] font-mono text-graphite pt-2 border-t border-rule">
                    Fingerprint Kanonik:{" "}
                    {checkResult.analysis.normalized_fingerprint.slice(0, 24)}...
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Editorial Rail */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="editorial-card p-5 space-y-3">
            <h2 className="font-serif text-lg font-semibold text-ink border-b border-rule pb-2">
              Prinsip Anti-False Positive
            </h2>
            <p className="text-sm text-graphite leading-relaxed">
              Klaim yang sudah diverifikasi sebagai{" "}
              <strong className="text-[#0F5132]">TERVERIFIKASI</strong> oleh
              meja redaksi akan langsung menampilkan status fakta beserta bukti
              resminya ketika diperiksa ulang oleh pembaca lain.
            </p>
            <p className="text-sm text-graphite leading-relaxed">
              Jika tautan atau materi visual serupa beredar ulang dengan narasi
              berbeda, sistem menandainya sebagai indikasi{" "}
              <strong className="text-[#92400E]">KONTEKS KELIRU</strong> untuk
              ditinjau ulang.
            </p>
          </div>

          <div className="editorial-card p-5 space-y-3">
            <h2 className="font-serif text-lg font-semibold text-ink border-b border-rule pb-2">
              Perangkat Literasi &amp; Rujukan
            </h2>
            <div className="space-y-2.5">
              <Link
                href="/directory"
                className="flex items-start gap-3 p-3 border border-rule bg-newsprint/50 hover:border-editorial transition-colors"
              >
                <ShieldCheck
                  className="w-5 h-5 text-editorial shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Direktori Akun Resmi
                  </p>
                  <p className="text-xs text-graphite mt-0.5">
                    Cocokkan handle instansi pemerintah, layanan publik, dan
                    media terverifikasi Dewan Pers.
                  </p>
                </div>
              </Link>

              <Link
                href="/simulasi"
                className="flex items-start gap-3 p-3 border border-rule bg-newsprint/50 hover:border-editorial transition-colors"
              >
                <CheckSquare
                  className="w-5 h-5 text-editorial shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Simulasi Tebak Fakta vs Manipulasi
                  </p>
                  <p className="text-xs text-graphite mt-0.5">
                    Uji ketelitian membaca 5 studi kasus terverifikasi dari
                    arsip redaksi.
                  </p>
                </div>
              </Link>

              <Link
                href="/metodologi"
                className="flex items-start gap-3 p-3 border border-rule bg-newsprint/50 hover:border-editorial transition-colors"
              >
                <BookOpen
                  className="w-5 h-5 text-editorial shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Metodologi &amp; Pedoman Hukum
                  </p>
                  <p className="text-xs text-graphite mt-0.5">
                    Pelajari kriteria 6 status cek fakta, bobot forensik URL,
                    dan kepatuhan UU ITE/UU PDP.
                  </p>
                </div>
              </Link>
            </div>
          </div>

          <div className="editorial-card p-5 bg-editorial text-newsprint space-y-2">
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-newsprint/80">
              <Info className="w-4 h-4" aria-hidden="true" />
              <span>Standar Verifikasi Ganda</span>
            </div>
            <p className="font-serif text-lg font-semibold leading-snug">
              Setiap laporan arsip wajib memuat minimal dua tautan bukti
              pembanding yang dapat diakses publik.
            </p>
            <p className="text-xs text-newsprint/80 leading-relaxed">
              Menemukan tautan rujukan yang sudah mati atau perlu klarifikasi?
              Gunakan tombol Lapor Tautan Mati atau Formulir Hak Jawab pada
              setiap halaman laporan.
            </p>
          </div>
        </aside>
      </section>

      {/* 3. Katalog Arsip Cek Fakta Publik */}
      <section
        id="arsip"
        aria-labelledby="arsip-heading"
        className="space-y-5 pt-4 border-t-2 border-ink"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-editorial font-semibold">
              Repository Pengetahuan Terpublikasi
            </p>
            <h2
              id="arsip-heading"
              className="font-serif text-2xl sm:text-3xl font-bold text-ink mt-1"
            >
              Katalog Arsip Cek Fakta ({archiveTotal})
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search
                className="w-4 h-4 text-graphite absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kata kunci atau kode VLD..."
                aria-label="Cari arsip cek fakta"
                className="editorial-input pl-9"
              />
            </div>

            <select
              value={selectedPlatform}
              onChange={(e) => setSelectedPlatform(e.target.value)}
              aria-label="Filter platform"
              className="editorial-input sm:w-40"
            >
              <option value="ALL">Semua Platform</option>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                fetchArchive({
                  q: searchQuery.trim(),
                  category: selectedCategory,
                  platform: selectedPlatform,
                  offset: 0,
                  append: false
                })
              }
              aria-label="Segarkan daftar arsip terbaru"
              className="editorial-btn-secondary text-xs py-2 px-3 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Terbaru</span>
            </button>
          </div>
        </div>

        {/* 6 Category Filter Pills */}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter kategori status">
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={
              "px-3 py-1.5 text-xs font-mono uppercase tracking-wider border transition-colors " +
              (selectedCategory === "ALL"
                ? "bg-ink text-newsprint border-ink"
                : "bg-paper text-graphite border-rule hover:border-ink hover:text-ink")
            }
          >
            Semua Kategori
          </button>
          {CATEGORY_STATUSES.map((cat: CategoryStatus) => {
            const meta = CATEGORY_META[cat];
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={
                  "px-3 py-1.5 text-xs font-mono uppercase tracking-wider border transition-colors " +
                  (active
                    ? meta.badgeClass + " font-semibold"
                    : "bg-paper text-graphite border-rule hover:border-ink hover:text-ink")
                }
              >
                {meta.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Archive List */}
        {archiveLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="editorial-card p-5 space-y-3">
                <div className="flex justify-between">
                  <div className="h-4 w-32 editorial-skeleton" />
                  <div className="h-5 w-28 editorial-skeleton" />
                </div>
                <div className="h-6 w-11/12 editorial-skeleton" />
                <div className="h-4 w-full editorial-skeleton" />
                <div className="h-4 w-3/4 editorial-skeleton" />
              </div>
            ))}
          </div>
        ) : archiveItems.length === 0 ? (
          <div className="editorial-card p-10 text-center space-y-2">
            <p className="font-serif text-lg font-semibold text-ink">
              Belum ada arsip yang sesuai dengan filter tersebut.
            </p>
            <p className="text-sm text-graphite">
              Coba hapus kata kunci pencarian atau pilih kategori lain.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {archiveItems.map((item, idx) => {
                const meta = CATEGORY_META[item.category_status];
                const isLeadLatest =
                  idx === 0 &&
                  selectedCategory === "ALL" &&
                  selectedPlatform === "ALL" &&
                  !searchQuery.trim();
                return (
                  <article
                    key={item.id}
                    className={
                      "editorial-card-interactive border-l-4 p-5 flex flex-col justify-between gap-4 " +
                      meta.borderClass +
                      (isLeadLatest ? " md:col-span-2" : "")
                    }
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs text-graphite flex flex-wrap items-center gap-2">
                          {isLeadLatest && (
                            <span className="px-2 py-0.5 bg-editorial text-newsprint text-[10px] font-semibold uppercase tracking-wider">
                              Terbaru
                            </span>
                          )}
                          <span>
                            <strong className="text-ink">{item.report_code}</strong>{" "}
                            &middot; {item.platform}
                          </span>
                        </span>
                        <StatusStamp status={item.category_status} size="sm" />
                      </div>

                      <h3 className="font-serif text-xl font-semibold text-ink leading-snug">
                        <Link
                          href={"/laporan/" + item.report_code}
                          className="hover:text-editorial transition-colors"
                        >
                          {item.claim_title}
                        </Link>
                      </h3>

                      <p className="text-sm text-graphite leading-relaxed line-clamp-3">
                        {item.verification_summary || item.claim_text}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-rule flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="font-mono text-graphite space-x-2">
                        <span>{formatJakartaDateTime(item.updated_at)}</span>
                        <span>&middot;</span>
                        <span>{item.check_count} cek</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveReport(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-rule bg-newsprint text-ink font-medium hover:border-ink"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ringkasan</span>
                        </button>
                        <Link
                          href={"/laporan/" + item.report_code}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-editorial text-editorial font-medium hover:bg-editorial hover:text-newsprint transition-colors"
                        >
                          <span>Laporan</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {archiveHasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() =>
                    fetchArchive({
                      q: searchQuery.trim(),
                      category: selectedCategory,
                      platform: selectedPlatform,
                      offset: archiveOffset,
                      append: true
                    })
                  }
                  disabled={loadingMore}
                  className="editorial-btn-secondary px-6"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Memuat arsip...</span>
                    </>
                  ) : (
                    <span>
                      Muat Lebih Banyak ({archiveItems.length} dari{" "}
                      {archiveTotal})
                    </span>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Detail Modal */}
      {activeReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-report-title"
          className="fixed inset-0 z-50 bg-ink/60 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-newsprint border border-ink w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-card">
            <div className="sticky top-0 z-10 bg-paper border-b border-rule px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-mono text-xs">
                <CheckCircle2 className="w-4 h-4 text-editorial" aria-hidden="true" />
                <span className="font-semibold text-ink">
                  {activeReport.report_code}
                </span>
                <span className="text-graphite">({activeReport.platform})</span>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={"/laporan/" + activeReport.report_code}
                  className="editorial-btn-primary text-xs py-1.5 px-3"
                >
                  <span>Halaman Mandiri</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveReport(null)}
                  aria-label="Tutup jendela detail laporan"
                  className="w-9 h-9 inline-flex items-center justify-center border border-rule bg-paper hover:border-ink"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              <h3 id="modal-report-title" className="sr-only">
                Detail Laporan {activeReport.report_code}
              </h3>

              <EditorialCard report={activeReport} />

              <div className="editorial-card p-5 space-y-3">
                <h4 className="font-mono text-xs uppercase tracking-wider font-semibold text-ink">
                  Narasi Klaim yang Diperiksa
                </h4>
                <p className="text-sm text-ink leading-relaxed whitespace-pre-line">
                  {activeReport.claim_text}
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-graphite pt-2 border-t border-rule">
                  <span>
                    Akun/Sumber: {activeReport.source_account || "Tidak dicantumkan"}
                  </span>
                  {activeReport.source_url && (
                    <span className="break-all">
                      URL Asal: {activeReport.source_url}
                    </span>
                  )}
                </div>
              </div>

              <div className="editorial-card p-5 space-y-2.5">
                <h4 className="font-mono text-xs uppercase tracking-wider font-semibold text-ink">
                  Tautan Bukti Pembanding ({activeReport.evidence_links.length})
                </h4>
                <ul className="space-y-2">
                  {activeReport.evidence_links.map((link) => (
                    <li key={link}>
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-mono text-editorial hover:underline break-all"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{link}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              <ReportInteractions report={activeReport} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

