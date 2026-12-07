"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileCheck2,
  ImagePlus,
  Loader2,
  RefreshCw,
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

type InspectorMode = "text" | "url" | "account" | "ocr";

const MODE_TABS: Array<{ id: InspectorMode; label: string }> = [
  { id: "text", label: "Teks & Pesan" },
  { id: "url", label: "Cek Tautan URL" },
  { id: "account", label: "Cek Akun Medsos" },
  { id: "ocr", label: "Scan Screenshot OCR" }
];

export function HomePortalClient({
  initialStats,
  initialArchive,
  initialTotal
}: HomePortalClientProps) {
  const { pushToast } = useToast();

  // Transparency metrics
  const [stats, setStats] = useState<PublicTransparencyStats>(initialStats);

  // Unified Omnibox Inspector state
  const [activeMode, setActiveMode] = useState<InspectorMode>("text");
  const [platform, setPlatform] = useState<PlatformType>("WhatsApp");
  const [sourceAccount, setSourceAccount] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [claimTitle, setClaimTitle] = useState("");
  const [claimText, setClaimText] = useState("");
  const [submittingCheck, setSubmittingCheck] = useState(false);
  const [checkResult, setCheckResult] = useState<CheckResponsePayload | null>(
    null
  );

  // Input refs for smooth mode switching
  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const accountInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLTextAreaElement | null>(null);

  // Ephemeral OCR state (RAM only, zero disk/Blob/DB storage)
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
      const res = await fetch("/api/stats", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as PublicTransparencyStats;
        setStats(data);
      }
    } catch {
      // Keep existing stats silently
    }
  }, []);

  // Sync archive when server props refresh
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
    }, 260);
    return () => clearTimeout(timer);
  }, [searchQuery, selectedCategory, selectedPlatform, fetchArchive]);

  const handleModeChange = (mode: InspectorMode) => {
    setActiveMode(mode);
    if (mode === "url") {
      setTimeout(() => urlInputRef.current?.focus(), 40);
    } else if (mode === "account") {
      setTimeout(() => accountInputRef.current?.focus(), 40);
    } else if (mode === "text") {
      setTimeout(() => textInputRef.current?.focus(), 40);
    }
  };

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

      // 2. Enhanced Client-Side Tesseract.js Fallback
      setOcrProgress(35);
      ocrCanvas = document.createElement("canvas");
      ocrCanvas.width = targetW;
      ocrCanvas.height = targetH;
      const ocrCtx = ocrCanvas.getContext("2d");
      if (ocrCtx && colorCanvas) {
        ocrCtx.drawImage(colorCanvas, 0, 0);
        const imageData = ocrCtx.getImageData(0, 0, targetW, targetH);
        const data = imageData.data;

        let totalLum = 0;
        const pixelCount = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          totalLum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        }
        const avgLum = pixelCount > 0 ? totalLum / pixelCount : 200;
        const invertDarkBg = avgLum < 115;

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
        tessedit_pageseg_mode: "11",
        preserve_interword_spaces: "1"
      });

      const result = await worker.recognize(ocrCanvas);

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
    const cleanedText = claimText.trim();
    const cleanedAccount = sourceAccount.trim();
    const cleanedUrl = sourceUrl.trim();

    // Auto-derive claim_title from first sentence if user left optional title blank
    let derivedTitle = claimTitle.trim();
    if (!derivedTitle) {
      const firstLine = cleanedText.split(/\r?\n/)[0]?.trim() || "";
      if (firstLine.length >= 6) {
        derivedTitle = firstLine.slice(0, 140);
      } else if (cleanedUrl) {
        derivedTitle = ("Pemeriksaan tautan " + cleanedUrl).slice(0, 140);
      } else if (cleanedAccount) {
        derivedTitle = ("Pemeriksaan akun " + cleanedAccount).slice(0, 140);
      }
    }

    const derivedText =
      cleanedText.length >= 12
        ? cleanedText
        : [
            cleanedText,
            cleanedAccount ? "Akun: " + cleanedAccount : "",
            cleanedUrl ? "Tautan: " + cleanedUrl : ""
          ]
            .filter(Boolean)
            .join(" | ");

    if (derivedTitle.length < 6 || derivedText.length < 12) {
      pushToast(
        "Masukkan narasi klaim minimal 12 karakter (atau tempel tautan/handle disertai konteks singkat).",
        "error"
      );
      return;
    }

    setSubmittingCheck(true);
    setCheckResult(null);

    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform,
          source_account: cleanedAccount,
          source_url: cleanedUrl,
          claim_title: derivedTitle,
          claim_text: derivedText
        })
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
    setActiveMode("text");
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
    if (score >= 70)
      return "text-status-manipulated-text bg-status-manipulated-bg border-status-manipulated-border";
    if (score >= 40)
      return "text-status-misleading-text bg-status-misleading-bg border-status-misleading-border";
    return "text-status-verified-text bg-status-verified-bg border-status-verified-border";
  };

  return (
    <div className="w-full py-10 sm:py-12 flex flex-col gap-12 sm:gap-14">
      {/* 1. Centered Modern Hero & Unified Omnibox Validator */}
      <section
        id="validator"
        className="max-w-[1160px] w-full mx-auto px-4 sm:px-6 flex flex-col items-center gap-7 sm:gap-8"
      >
        <div className="flex flex-col items-center text-center gap-3.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cobalt-tint border border-cobalt-border font-mono text-xs text-cobalt uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-cobalt" aria-hidden="true" />
            <span>Forensik Digital &amp; Arsip Terverifikasi</span>
            {stats.fallback_mode && (
              <span className="ml-1 text-[10px] text-status-misleading-text">
                · Pratinjau In-Memory
              </span>
            )}
          </span>
          <h1 className="font-sans text-3xl sm:text-[44px] sm:leading-[50px] tracking-[-0.03em] font-bold text-obsidian text-balance max-w-3xl">
            Validasi klaim media sosial dalam hitungan detik.
          </h1>
          <p className="font-sans text-sm sm:text-base text-slateink max-w-2xl leading-relaxed text-pretty">
            Cocokkan pesan berantai, tautan mencurigakan, dan keaslian akun
            terhadap repository terkurasi sebelum membagikan.
          </p>
        </div>

        {/* Unified Modern Inspector Card */}
        <div className="w-full bg-card border border-line rounded-[20px] shadow-ambient overflow-hidden">
          {/* Top Bar inside Omnibox: Segmented Mode Tabs + Quick-Demo Pills */}
          <div className="px-4 sm:px-6 py-3.5 border-b border-line bg-canvas/60 flex items-center justify-between gap-3 flex-wrap">
            <div
              className="flex items-center gap-1 flex-wrap"
              role="tablist"
              aria-label="Mode inspeksi klaim"
            >
              {MODE_TABS.map((tab) => {
                const isActive = activeMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleModeChange(tab.id)}
                    className={
                      "px-3 py-1.5 rounded-lg font-sans text-xs transition-colors " +
                      (isActive
                        ? "bg-card border border-line font-semibold text-obsidian shadow-sm"
                        : "border border-transparent text-slateink hover:text-obsidian")
                    }
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => applySamplePreset("verified")}
                className="px-2.5 py-1 rounded-full bg-status-verified-bg text-status-verified-text border border-status-verified-border/70 font-sans text-xs font-medium hover:opacity-85 transition-opacity"
              >
                Isi Contoh Valid
              </button>
              <button
                type="button"
                onClick={() => applySamplePreset("phishing")}
                className="px-2.5 py-1 rounded-full bg-status-manipulated-bg text-status-manipulated-text border border-status-manipulated-border/70 font-sans text-xs font-medium hover:opacity-85 transition-opacity"
              >
                Isi Contoh Hoaks
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmitCheck} className="p-4 sm:p-6 flex flex-col gap-4">
            {/* Sleek 3-Column Input Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-mono text-xs text-slateink">Platform</span>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as PlatformType)}
                  className="editorial-input py-2"
                  required
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-mono text-xs text-slateink">
                  Handle Akun
                </span>
                <input
                  ref={accountInputRef}
                  type="text"
                  maxLength={120}
                  value={sourceAccount}
                  onChange={(e) => setSourceAccount(e.target.value)}
                  placeholder="@kemenkes_ri"
                  className={
                    "editorial-input py-2 " +
                    (activeMode === "account"
                      ? "ring-2 ring-cobalt/30 border-cobalt bg-card"
                      : "")
                  }
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-mono text-xs text-slateink">
                  Tautan Opsional
                </span>
                <input
                  ref={urlInputRef}
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className={
                    "editorial-input py-2 font-mono text-xs sm:text-sm " +
                    (activeMode === "url"
                      ? "ring-2 ring-cobalt/30 border-cobalt bg-card"
                      : "")
                  }
                />
              </label>
            </div>

            {/* Optional Claim Title Input (auto-filled from text if left empty) */}
            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-slateink">
                  Judul / Ringkasan Klaim (Opsional)
                </span>
                <span className="font-mono text-[11px] text-slateink/80">
                  Normalisasi slang &amp; leetspeak aktif
                </span>
              </div>
              <input
                type="text"
                maxLength={255}
                value={claimTitle}
                onChange={(e) => setClaimTitle(e.target.value)}
                placeholder="Kosongkan untuk otomatis memakai kalimat pertama narasi"
                className="editorial-input py-2"
              />
            </label>

            {/* Main Clean Textarea */}
            <textarea
              ref={textInputRef}
              rows={4}
              maxLength={5000}
              value={claimText}
              onChange={(e) => setClaimText(e.target.value)}
              placeholder="Tempel narasi pesan berantai, takarir unggahan, atau gunakan Scan Screenshot OCR di bawah..."
              className="editorial-input resize-y min-h-[104px]"
            />

            {/* Expanded OCR Ephemeral Dropzone when OCR tab active OR OCR feedback visible */}
            {(activeMode === "ocr" || ocrLoading || ephemeralSummary) && (
              <div className="rounded-queue border border-dashed border-cobalt-border bg-cobalt-tint/40 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-obsidian">
                      Pemindai Teks Screenshot Ephemeral (AI OCR + Fallback Browser)
                    </p>
                    <p className="text-xs text-slateink">
                      Teks diekstrak sementara di memori lalu gambar langsung
                      dibuang tanpa disimpan ke disk, Vercel Blob, maupun
                      database.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={ocrLoading}
                    onClick={() => fileInputRef.current?.click()}
                    className="editorial-btn-secondary text-xs py-2 px-3.5 shrink-0"
                  >
                    {ocrLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-cobalt" aria-hidden="true" />
                        <span>Memindai ({ocrProgress}%)</span>
                      </>
                    ) : (
                      <>
                        <ImagePlus className="w-3.5 h-3.5 text-cobalt" aria-hidden="true" />
                        <span>Pilih File Gambar</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-start gap-2 rounded-lg bg-status-misleading-bg border border-status-misleading-border px-3 py-2 text-xs text-status-misleading-text">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Privasi UU PDP No. 27 Tahun 2022: Sensor nomor telepon, NIK,
                    wajah, dan identitas pribadi warga sipil pada screenshot
                    sebelum dipindai.
                  </span>
                </div>

                {ephemeralSummary && (
                  <p className="rounded-lg bg-status-verified-bg border border-status-verified-border px-3 py-2 font-mono text-xs text-status-verified-text">
                    {ephemeralSummary}
                  </p>
                )}
              </div>
            )}

            {/* Hidden Ephemeral File Input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleEphemeralScreenshot}
              disabled={ocrLoading}
              className="sr-only"
              aria-label="Unggah tangkapan layar OCR ephemeral"
            />

            {/* Bottom Utility Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={ocrLoading}
                  onClick={() => {
                    setActiveMode("ocr");
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-control bg-card border border-line font-sans text-xs font-medium text-obsidian hover:bg-canvas hover:border-line-strong transition-colors disabled:opacity-50"
                >
                  {ocrLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-cobalt" aria-hidden="true" />
                  ) : (
                    <ImagePlus className="w-4 h-4 text-slateink" aria-hidden="true" />
                  )}
                  <span>
                    {ocrLoading
                      ? "Membaca OCR (" + ocrProgress + "%)..."
                      : "Upload Screenshot (OCR Ephemeral)"}
                  </span>
                </button>

                <span
                  className="inline-flex items-center gap-1.5 font-sans text-xs text-slateink"
                  title="Gambar diproses ephemeral di memori dan tidak disimpan sesuai UU PDP No. 27 Tahun 2022. Hasil pre-screening bersifat indikatif."
                >
                  <ShieldCheck className="w-4 h-4 text-cobalt shrink-0" aria-hidden="true" />
                  <span>Privasi UU PDP &middot; Indikatif Non-Vonis</span>
                </span>
              </div>

              <button
                type="submit"
                disabled={submittingCheck || ocrLoading}
                className="editorial-btn-primary px-5 py-2.5 shrink-0"
              >
                {submittingCheck ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Memeriksa...</span>
                  </>
                ) : (
                  <>
                    <span>Periksa Klaim</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>

            {/* Live Inspection Result Panel */}
            {checkResult && (
              <div
                aria-live="polite"
                className="mt-2 p-5 rounded-queue bg-forensic border border-line space-y-4"
              >
                {checkResult.match_type === "REPOSITORY_VERIFIED_MATCH" &&
                  checkResult.repository && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
                        <div className="space-y-0.5">
                          <span className="font-mono text-[11px] uppercase tracking-wider text-status-verified-text font-semibold">
                            Kecocokan Repository Terverifikasi
                          </span>
                          <p className="font-mono text-xs text-slateink tabular-nums">
                            {checkResult.repository.report_code} &middot; Dicek{" "}
                            {checkResult.repository.check_count} kali
                          </p>
                        </div>
                        <StatusStamp
                          status={checkResult.repository.category_status}
                          size="lg"
                        />
                      </div>

                      <h3 className="font-sans text-lg font-bold text-obsidian">
                        {checkResult.repository.claim_title}
                      </h3>

                      <p className="text-sm text-obsidian leading-relaxed bg-card p-4 rounded-control border border-line">
                        {checkResult.repository.verification_summary}
                      </p>

                      {checkResult.repository.evidence_links.length > 0 && (
                        <div className="space-y-1.5">
                          <h4 className="font-mono text-xs uppercase tracking-wider font-semibold text-slateink">
                            Bukti Pembanding Resmi
                          </h4>
                          <ul className="space-y-1">
                            {checkResult.repository.evidence_links.map((link) => (
                              <li key={link}>
                                <a
                                  href={link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs font-mono text-cobalt hover:underline break-all"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>{link}</span>
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="pt-1 flex flex-wrap gap-2">
                        <Link
                          href={"/laporan/" + checkResult.repository.report_code}
                          className="editorial-btn-primary text-xs py-2 px-3.5"
                        >
                          <span>Buka Laporan Mandiri</span>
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
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
                      <div>
                        <span className="font-mono text-[11px] uppercase tracking-wider text-status-misleading-text font-semibold">
                          Indikasi Perubahan Konteks (Pre-Screening)
                        </span>
                        <p className="font-mono text-xs text-slateink tabular-nums">
                          Nomor Antrean:{" "}
                          {checkResult.queued_report?.report_code || "-"}
                        </p>
                      </div>
                      <StatusStamp status="KONTEKS_KELIRU" size="lg" />
                    </div>
                    <p className="text-sm text-obsidian leading-relaxed">
                      {checkResult.message}
                    </p>
                    {checkResult.related_verified_report && (
                      <div className="p-3.5 rounded-control bg-status-misleading-bg border border-status-misleading-border space-y-1.5">
                        <p className="font-mono text-[11px] uppercase text-status-misleading-text font-semibold">
                          Arsip Terverifikasi Terkait (
                          {checkResult.related_verified_report.report_code})
                        </p>
                        <p className="text-sm font-semibold text-obsidian">
                          {checkResult.related_verified_report.claim_title}
                        </p>
                        <Link
                          href={
                            "/laporan/" +
                            checkResult.related_verified_report.report_code
                          }
                          className="inline-flex items-center gap-1 text-xs font-mono text-cobalt hover:underline"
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
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
                      <div>
                        <span className="font-mono text-[11px] uppercase tracking-wider text-slateink font-semibold">
                          Hasil Pre-Screening Otomatis (Non-Vonis)
                        </span>
                        <p className="font-mono text-xs text-obsidian mt-0.5 tabular-nums">
                          Antrean Moderasi:{" "}
                          <strong>
                            {checkResult.queued_report?.report_code || "-"}
                          </strong>
                        </p>
                      </div>
                      <div
                        className={
                          "px-3 py-1 rounded-full border font-mono text-xs font-semibold tabular-nums " +
                          riskToneClass(checkResult.analysis.risk_score)
                        }
                      >
                        Skor Risiko: {checkResult.analysis.risk_score}/100
                      </div>
                    </div>

                    <p className="text-sm text-obsidian leading-relaxed">
                      {checkResult.message}
                    </p>

                    <div className="space-y-2">
                      <h4 className="font-mono text-xs uppercase tracking-wider font-semibold text-slateink">
                        Sinyal Forensik Teks, Tautan &amp; Akun (
                        {checkResult.analysis.triggers.length})
                      </h4>
                      {checkResult.analysis.triggers.length === 0 ? (
                        <p className="text-xs text-slateink bg-card border border-line rounded-control p-3">
                          Tidak terdeteksi kata pemicu urgensi, pemendek URL,
                          indikasi domain tiruan, maupun akun tiruan pada
                          pemeriksaan awal. Klaim masuk antrean untuk triangulasi
                          bukti verifikator.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {checkResult.analysis.triggers.map((trig, idx) => (
                            <li
                              key={trig.type + "-" + idx}
                              className="p-3 rounded-control bg-card border border-line text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-obsidian flex items-center gap-1.5">
                                  <ShieldAlert
                                    className="w-3.5 h-3.5 text-status-manipulated-text shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>{trig.label}</span>
                                </span>
                                <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-canvas border border-line text-slateink shrink-0">
                                  +{trig.weight} bobot
                                </span>
                              </div>
                              <p className="text-slateink leading-relaxed">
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
                                  className="inline-flex items-center gap-1 font-mono text-cobalt hover:underline"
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

                    <p className="text-[11px] font-mono text-slateink pt-2 border-t border-line">
                      Fingerprint Kanonik:{" "}
                      {checkResult.analysis.normalized_fingerprint.slice(0, 24)}...
                    </p>
                  </>
                )}
              </div>
            )}
          </form>
        </div>
      </section>

      {/* 2. Bento Grid Transparency & Quick Tools Strip (4 Modern Bento Cards) */}
      <section
        aria-label="Ringkasan Transparansi & Perangkat"
        className="max-w-[1160px] w-full mx-auto px-4 sm:px-6 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {/* Card 1: Klaim Terverifikasi */}
          <article className="h-full bg-card border border-line rounded-card p-5 shadow-ambient flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-xs font-medium text-slateink">
                Klaim Terverifikasi
              </span>
              <FileCheck2
                className="w-4 h-4 text-status-verified-text shrink-0"
                aria-hidden="true"
              />
            </div>
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <span className="font-sans text-4xl font-bold tracking-[-0.03em] text-obsidian tabular-nums">
                {stats.total_verified_claims}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-status-verified-bg text-status-verified-text font-mono text-[11px] font-medium">
                +100% Bukti Ganda
              </span>
            </div>
          </article>

          {/* Card 2: Direktori Akun Resmi */}
          <article className="h-full bg-card border border-line rounded-card p-5 shadow-ambient flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-xs font-medium text-slateink">
                Direktori Akun Resmi
              </span>
              <BadgeCheck
                className="w-4 h-4 text-cobalt shrink-0"
                aria-hidden="true"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-sans text-4xl font-bold tracking-[-0.03em] text-obsidian tabular-nums">
                {stats.total_official_accounts}
              </span>
              <Link
                href="/directory"
                className="inline-flex items-center gap-1 font-sans text-xs font-semibold text-cobalt hover:underline"
              >
                <span>Cek Akun Instansi</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </article>

          {/* Card 3: Simulasi Literasi */}
          <article className="h-full bg-card border border-line rounded-card p-5 shadow-ambient flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="font-sans text-xs font-semibold text-cobalt">
                Simulasi Literasi
              </span>
              <p className="font-sans text-sm font-medium text-obsidian leading-snug">
                Uji ketelitianmu membedakan fakta &amp; manipulasi
              </p>
            </div>
            <div>
              <Link
                href="/simulasi"
                className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-control bg-cobalt-tint border border-cobalt-border font-sans text-xs font-semibold text-cobalt hover:bg-cobalt hover:text-card transition-colors"
              >
                Mulai Kuis
              </Link>
            </div>
          </article>

          {/* Card 4: Pedoman & Hak Jawab */}
          <article className="h-full bg-card border border-line rounded-card p-5 shadow-ambient flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-xs font-medium text-slateink">
                  Pedoman &amp; Hak Jawab
                </span>
                <span className="font-mono text-[11px] text-slateink tabular-nums">
                  {stats.total_handled_replies} tuntas
                </span>
              </div>
              <p className="font-sans text-sm font-medium text-obsidian leading-snug">
                Standar IFCN, UU ITE Pasal 27A &amp; UU PDP
              </p>
            </div>
            <Link
              href="/metodologi"
              className="inline-flex items-center gap-1 font-sans text-xs font-semibold text-obsidian hover:text-cobalt transition-colors"
            >
              <span>Pelajari Metodologi</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </article>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-mono text-slateink">
          <span>
            Pembaruan transparansi redaksi: {stats.last_updated_wib}
          </span>
          <button
            type="button"
            onClick={refreshStats}
            className="inline-flex items-center gap-1 text-cobalt hover:underline"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>Segarkan Statistik</span>
          </button>
        </div>
      </section>

      {/* 3. Curated Fact-Check Archive Section (3-Column Modern Card Grid) */}
      <section
        id="arsip"
        aria-labelledby="arsip-heading"
        className="max-w-[1160px] w-full mx-auto px-4 sm:px-6 flex flex-col gap-6"
      >
        {/* Header Bar: Title + Pill Filters + Rounded Search & Platform */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2
                id="arsip-heading"
                className="font-sans text-2xl font-bold tracking-[-0.02em] text-obsidian"
              >
                Arsip Cek Fakta Terbaru
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-card border border-line font-mono text-xs text-slateink tabular-nums">
                {archiveTotal}
              </span>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <label className="relative flex-1 sm:w-64">
                <span className="sr-only">Cari arsip cek fakta</span>
                <Search
                  className="w-4 h-4 text-slateink absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode VLD atau klaim..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-full bg-card border border-line text-xs sm:text-sm text-obsidian placeholder:text-slateink/60 focus:border-cobalt focus:ring-1 focus:ring-cobalt focus:outline-none"
                />
              </label>

              <select
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
                aria-label="Filter platform"
                className="px-3 py-1.5 rounded-full bg-card border border-line text-xs text-obsidian focus:border-cobalt focus:outline-none"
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
                aria-label="Segarkan arsip terbaru"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-line text-xs font-medium text-obsidian hover:border-line-strong hover:bg-canvas transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5 text-slateink" aria-hidden="true" />
                <span>Segarkan</span>
              </button>
            </div>
          </div>

          {/* Sleek Pill Filter Tabs */}
          <div
            className="flex items-center gap-1.5 flex-wrap"
            role="tablist"
            aria-label="Filter status verifikasi"
          >
            <button
              type="button"
              onClick={() => setSelectedCategory("ALL")}
              className={
                "px-3 py-1.5 rounded-full font-sans text-xs font-medium transition-colors " +
                (selectedCategory === "ALL"
                  ? "bg-obsidian text-card"
                  : "bg-card border border-line text-slateink hover:text-obsidian hover:border-line-strong")
              }
            >
              Semua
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
                    "px-3 py-1.5 rounded-full font-sans text-xs font-medium transition-colors " +
                    (active
                      ? "bg-obsidian text-card"
                      : "bg-card border border-line text-slateink hover:text-obsidian hover:border-line-strong")
                  }
                >
                  {meta.label.replace(" (Fakta)", "")}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3-Column Modern Card Grid */}
        {archiveLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="bg-card border border-line rounded-card p-5 shadow-ambient space-y-3"
              >
                <div className="flex justify-between">
                  <div className="h-5 w-28 editorial-skeleton rounded-full" />
                  <div className="h-4 w-24 editorial-skeleton" />
                </div>
                <div className="h-5 w-20 editorial-skeleton" />
                <div className="h-6 w-11/12 editorial-skeleton" />
                <div className="h-4 w-full editorial-skeleton" />
                <div className="h-4 w-3/4 editorial-skeleton" />
              </div>
            ))}
          </div>
        ) : archiveItems.length === 0 ? (
          <div className="bg-card border border-line rounded-card p-10 text-center space-y-2 shadow-ambient">
            <p className="font-sans text-base font-semibold text-obsidian">
              Belum ada arsip yang sesuai dengan filter tersebut.
            </p>
            <p className="text-sm text-slateink">
              Coba hapus kata kunci pencarian atau pilih kategori lain.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
              {archiveItems.map((item, idx) => {
                const isLatestTop =
                  idx === 0 &&
                  selectedCategory === "ALL" &&
                  selectedPlatform === "ALL" &&
                  !searchQuery.trim();

                return (
                  <article
                    key={item.id}
                    className={
                      "h-full bg-card border rounded-card p-5 shadow-ambient flex flex-col justify-between gap-4 hover:border-line-strong transition-all " +
                      (isLatestTop
                        ? "border-cobalt/50 ring-1 ring-cobalt/15"
                        : "border-line")
                    }
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <StatusStamp status={item.category_status} size="sm" />
                        <span className="font-mono text-xs text-slateink tabular-nums">
                          {item.report_code}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          {isLatestTop && (
                            <span className="px-2 py-0.5 rounded-md bg-cobalt-tint border border-cobalt-border font-mono text-[11px] font-semibold text-cobalt uppercase">
                              Terbaru
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-md bg-canvas border border-line font-mono text-xs text-slateink">
                            {item.platform}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-slateink tabular-nums">
                          {formatJakartaDateTime(item.updated_at)}
                        </span>
                      </div>

                      <h3 className="font-sans text-[17px] leading-[24px] font-semibold tracking-[-0.01em] text-obsidian line-clamp-2 text-balance">
                        <Link
                          href={"/laporan/" + item.report_code}
                          className="hover:text-cobalt transition-colors"
                        >
                          {item.claim_title}
                        </Link>
                      </h3>

                      <p className="font-sans text-[13px] leading-[19px] text-slateink line-clamp-2 text-pretty">
                        {item.verification_summary || item.claim_text}
                      </p>
                    </div>

                    <footer className="pt-3 border-t border-line flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-slateink tabular-nums">
                        {item.evidence_links.length} Sumber Bukti
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setActiveReport(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-canvas border border-line text-xs font-medium text-obsidian hover:border-line-strong transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 text-slateink" aria-hidden="true" />
                          <span>Ringkasan</span>
                        </button>
                        <Link
                          href={"/laporan/" + item.report_code}
                          aria-label={"Buka laporan " + item.report_code}
                          className="w-8 h-8 rounded-full bg-canvas border border-line flex items-center justify-center text-obsidian hover:bg-obsidian hover:text-card hover:border-obsidian transition-colors"
                        >
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </footer>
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
                  className="editorial-btn-secondary rounded-full px-6"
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

      {/* Preserved Full Detail Modal (EditorialCard PNG + Evidence + Embed + Broken Link + Right of Reply) */}
      {activeReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-report-title"
          className="fixed inset-0 z-50 bg-obsidian/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-canvas border border-line rounded-[20px] w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-card">
            <div className="sticky top-0 z-10 bg-card border-b border-line px-5 py-3.5 flex items-center justify-between gap-3 rounded-t-[20px]">
              <div className="flex items-center gap-2 font-mono text-xs">
                <CheckCircle2
                  className="w-4 h-4 text-status-verified-text"
                  aria-hidden="true"
                />
                <span className="font-semibold text-obsidian">
                  {activeReport.report_code}
                </span>
                <span className="text-slateink">({activeReport.platform})</span>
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
                  className="w-9 h-9 rounded-control inline-flex items-center justify-center border border-line bg-card hover:border-line-strong"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <h3 id="modal-report-title" className="sr-only">
                Detail Laporan {activeReport.report_code}
              </h3>

              <EditorialCard report={activeReport} />

              <div className="editorial-card p-5 space-y-3">
                <h4 className="font-mono text-xs uppercase tracking-wider font-semibold text-slateink">
                  Narasi Klaim yang Diperiksa
                </h4>
                <p className="text-sm text-obsidian leading-relaxed whitespace-pre-line">
                  {activeReport.claim_text}
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-slateink pt-2 border-t border-line">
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
                <h4 className="font-mono text-xs uppercase tracking-wider font-semibold text-slateink">
                  Tautan Bukti Pembanding ({activeReport.evidence_links.length})
                </h4>
                <ul className="space-y-2">
                  {activeReport.evidence_links.map((link) => (
                    <li key={link}>
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-mono text-cobalt hover:underline break-all"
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
