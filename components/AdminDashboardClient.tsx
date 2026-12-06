"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  ExternalLink,
  Flame,
  GitMerge,
  Inbox,
  Link2Off,
  Loader2,
  LogOut,
  MessageSquare,
  Plus,
  Printer,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Trash2
} from "lucide-react";
import { DuplicateCluster } from "@/lib/analyzer";
import {
  AdminAuditLogRecord,
  BrokenLinkReportRecord,
  CATEGORY_META,
  CATEGORY_STATUSES,
  CategoryStatus,
  ENTITY_CATEGORIES,
  EntityCategory,
  HeuristicPatternRecord,
  OfficialAccountRecord,
  PATTERN_TYPES,
  PLATFORMS,
  PatternCategoryType,
  PlatformType,
  QUICK_REPLY_SNIPPETS,
  RepositoryRecord,
  RightOfReplyRecord,
  formatJakartaDateTime
} from "@/lib/types";
import { BrandLogo } from "./BrandLogo";
import { StatusStamp } from "./StatusStamp";
import { useToast } from "./ToastProvider";

type AdminTab =
  | "queue"
  | "patterns"
  | "directory"
  | "feedback"
  | "report"
  | "logs";

interface MonthlyReportData {
  period: {
    month: number;
    year: number;
    timezone: string;
    generated_at_wib: string;
  };
  summary: {
    total_claims_recorded: number;
    total_user_checks: number;
    total_published: number;
    avg_verification_hours: number;
  };
  category_distribution: Record<string, number>;
  platform_distribution: Array<{ platform: string; count: number }>;
  top_triggers: Array<{ label: string; count: number }>;
  records: Array<{
    id: number;
    report_code: string;
    claim_title: string;
    platform: string;
    category_status: CategoryStatus;
    risk_score: number;
    check_count: number;
    is_published: boolean;
    created_at: string;
    updated_at: string;
  }>;
}

function readCsrfCookie(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)tilikfakta_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

function adminMutateHeaders(): HeadersInit {
  return {
    "Content-Type": "application/json",
    "X-CSRF-Token": readCsrfCookie()
  };
}

export function AdminDashboardClient({ username }: { username: string }) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTab>("queue");
  const [loadedTabs, setLoadedTabs] = useState<Record<AdminTab, boolean>>({
    queue: false,
    patterns: false,
    directory: false,
    feedback: false,
    report: false,
    logs: false
  });

  // TAB 1: Moderation Queue & Merge Queue
  const [queueScope, setQueueScope] = useState<"queue" | "published">("queue");
  const [queueSort, setQueueSort] = useState<"trending" | "latest">("trending");
  const [queueSearch, setQueueSearch] = useState("");
  const [queueItems, setQueueItems] = useState<RepositoryRecord[]>([]);
  const [duplicateClusters, setDuplicateClusters] = useState<DuplicateCluster[]>(
    []
  );
  const [trendingCount, setTrendingCount] = useState(0);
  const [queueLoading, setQueueLoading] = useState(false);

  // Curate / Merge editor state
  const [editingItem, setEditingItem] = useState<RepositoryRecord | null>(null);
  const [mergingCluster, setMergingCluster] = useState<DuplicateCluster | null>(
    null
  );
  const [editTitle, setEditTitle] = useState("");
  const [editStatus, setEditStatus] =
    useState<CategoryStatus>("TERVERIFIKASI");
  const [editSummary, setEditSummary] = useState("");
  const [editEvidenceText, setEditEvidenceText] = useState("");
  const [savingVerification, setSavingVerification] = useState(false);
  const [confirmDeleteRepoId, setConfirmDeleteRepoId] = useState<number | null>(
    null
  );

  // TAB 2: Heuristic Patterns
  const [patterns, setPatterns] = useState<HeuristicPatternRecord[]>([]);
  const [patternsLoading, setPatternsLoading] = useState(false);
  const [patternTypeFilter, setPatternTypeFilter] = useState<string>("ALL");
  const [newPatternKeyword, setNewPatternKeyword] = useState("");
  const [newPatternType, setNewPatternType] =
    useState<PatternCategoryType>("KATA_PEMICU");
  const [newPatternWeight, setNewPatternWeight] = useState(20);
  const [savingPattern, setSavingPattern] = useState(false);

  // TAB 3: Official Accounts Directory
  const [accounts, setAccounts] = useState<OfficialAccountRecord[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [newEntityName, setNewEntityName] = useState("");
  const [newEntityCategory, setNewEntityCategory] =
    useState<EntityCategory>("Pemerintah");
  const [newEntityPlatform, setNewEntityPlatform] =
    useState<PlatformType>("Instagram");
  const [newEntityHandle, setNewEntityHandle] = useState("");
  const [newEntityUrl, setNewEntityUrl] = useState("");
  const [newEntityDesc, setNewEntityDesc] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);

  // TAB 4: Replies & Broken Links
  const [replies, setReplies] = useState<RightOfReplyRecord[]>([]);
  const [brokenLinks, setBrokenLinks] = useState<BrokenLinkReportRecord[]>([]);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [replyNotes, setReplyNotes] = useState<Record<number, string>>({});
  const [replacementUrls, setReplacementUrls] = useState<Record<number, string>>(
    {}
  );

  // TAB 5: Monthly Report
  const nowJakarta = new Date();
  const [reportMonth, setReportMonth] = useState<number>(
    nowJakarta.getMonth() + 1
  );
  const [reportYear, setReportYear] = useState<number>(
    nowJakarta.getFullYear()
  );
  const [reportData, setReportData] = useState<MonthlyReportData | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  // TAB 6: Audit Logs
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const fetchQueue = useCallback(
    async (
      scope: "queue" | "published" = queueScope,
      sort: "trending" | "latest" = queueSort,
      q: string = queueSearch
    ) => {
      setQueueLoading(true);
      try {
        const params = new URLSearchParams({
          scope,
          sort,
          q: q.trim(),
          limit: "30",
          offset: "0"
        });
        const res = await fetch("/api/admin/verify?" + params.toString());
        if (res.status === 401) {
          router.push("/admin/login");
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          pushToast(json.error || "Gagal memuat antrean moderasi.", "error");
          return;
        }
        setQueueItems((json.items || []) as RepositoryRecord[]);
        setDuplicateClusters(
          (json.duplicate_clusters || []) as DuplicateCluster[]
        );
        setTrendingCount(Number(json.trending_count ?? 0));
        setLoadedTabs((prev) => ({ ...prev, queue: true }));
      } catch {
        pushToast("Gagal terhubung saat memuat antrean.", "error");
      } finally {
        setQueueLoading(false);
      }
    },
    [queueScope, queueSort, queueSearch, pushToast, router]
  );

  const fetchPatterns = useCallback(async () => {
    setPatternsLoading(true);
    try {
      const res = await fetch("/api/admin/patterns");
      const json = await res.json();
      if (res.ok) {
        setPatterns((json.items || []) as HeuristicPatternRecord[]);
        setLoadedTabs((prev) => ({ ...prev, patterns: true }));
      }
    } catch {
      pushToast("Gagal memuat kamus pola.", "error");
    } finally {
      setPatternsLoading(false);
    }
  }, [pushToast]);

  const fetchAccounts = useCallback(async () => {
    setAccountsLoading(true);
    try {
      const res = await fetch("/api/admin/directory");
      const json = await res.json();
      if (res.ok) {
        setAccounts((json.items || []) as OfficialAccountRecord[]);
        setLoadedTabs((prev) => ({ ...prev, directory: true }));
      }
    } catch {
      pushToast("Gagal memuat direktori akun resmi.", "error");
    } finally {
      setAccountsLoading(false);
    }
  }, [pushToast]);

  const fetchFeedback = useCallback(async () => {
    setFeedbackLoading(true);
    try {
      const [repRes, brkRes] = await Promise.all([
        fetch("/api/admin/replies"),
        fetch("/api/admin/broken-links")
      ]);
      const [repJson, brkJson] = await Promise.all([
        repRes.json(),
        brkRes.json()
      ]);
      if (repRes.ok) setReplies((repJson.items || []) as RightOfReplyRecord[]);
      if (brkRes.ok)
        setBrokenLinks((brkJson.items || []) as BrokenLinkReportRecord[]);
      setLoadedTabs((prev) => ({ ...prev, feedback: true }));
    } catch {
      pushToast("Gagal memuat Hak Jawab dan laporan tautan mati.", "error");
    } finally {
      setFeedbackLoading(false);
    }
  }, [pushToast]);

  const fetchMonthlyReport = useCallback(
    async (month: number = reportMonth, year: number = reportYear) => {
      setReportLoading(true);
      try {
        const params = new URLSearchParams({
          month: String(month),
          year: String(year),
          format: "json"
        });
        const res = await fetch("/api/admin/report?" + params.toString());
        const json = await res.json();
        if (res.ok) {
          setReportData(json as MonthlyReportData);
          setLoadedTabs((prev) => ({ ...prev, report: true }));
        } else {
          pushToast(json.error || "Gagal memuat laporan bulanan.", "error");
        }
      } catch {
        pushToast("Gagal memuat laporan bulanan.", "error");
      } finally {
        setReportLoading(false);
      }
    },
    [reportMonth, reportYear, pushToast]
  );

  const fetchAuditLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await fetch("/api/admin/logs?limit=50&offset=0");
      const json = await res.json();
      if (res.ok) {
        setAuditLogs((json.items || []) as AdminAuditLogRecord[]);
        setLoadedTabs((prev) => ({ ...prev, logs: true }));
      }
    } catch {
      pushToast("Gagal memuat log audit keamanan.", "error");
    } finally {
      setLogsLoading(false);
    }
  }, [pushToast]);

  // Client-side tab cache: only fetch a tab automatically on first visit
  useEffect(() => {
    if (activeTab === "queue" && !loadedTabs.queue) fetchQueue();
    if (activeTab === "patterns" && !loadedTabs.patterns) fetchPatterns();
    if (activeTab === "directory" && !loadedTabs.directory) fetchAccounts();
    if (activeTab === "feedback" && !loadedTabs.feedback) fetchFeedback();
    if (activeTab === "report" && !loadedTabs.report) fetchMonthlyReport();
    if (activeTab === "logs" && !loadedTabs.logs) fetchAuditLogs();
  }, [
    activeTab,
    loadedTabs,
    fetchQueue,
    fetchPatterns,
    fetchAccounts,
    fetchFeedback,
    fetchMonthlyReport,
    fetchAuditLogs
  ]);

  const openEditorForItem = (item: RepositoryRecord) => {
    setMergingCluster(null);
    setEditingItem(item);
    setEditTitle(item.claim_title);
    setEditStatus(
      item.category_status === "BELUM_TERVERIFIKASI"
        ? "MENYESATKAN"
        : item.category_status
    );
    setEditSummary(item.verification_summary || "");
    setEditEvidenceText(item.evidence_links.join("\n"));
  };

  const openMergeEditor = (cluster: DuplicateCluster) => {
    setEditingItem(null);
    setMergingCluster(cluster);
    setEditTitle(cluster.primary.claim_title);
    setEditStatus("MANIPULASI");
    setEditSummary(cluster.primary.verification_summary || "");
    setEditEvidenceText(cluster.primary.evidence_links.join("\n"));
  };

  const parseEvidenceLines = (): string[] =>
    editEvidenceText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSaveVerification = async (
    action: "PUBLISH" | "UPDATE_DRAFT"
  ) => {
    if (!editingItem) return;
    const links = parseEvidenceLines();
    if (action === "PUBLISH" && links.length < 2) {
      pushToast(
        "Wajib mengisi minimal 2 tautan bukti kredibel (1 URL per baris) sebelum menerbitkan laporan.",
        "error"
      );
      return;
    }

    setSavingVerification(true);
    try {
      const res = await fetch("/api/admin/verify", {
        method: "POST",
        headers: adminMutateHeaders(),
        body: JSON.stringify({
          id: editingItem.id,
          action,
          claim_title: editTitle.trim(),
          category_status: editStatus,
          verification_summary: editSummary.trim(),
          evidence_links: links
        })
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Gagal menyimpan verifikasi.", "error");
        return;
      }

      // Optimistic local state update + invalidate logs/report cache
      if (action === "PUBLISH" && queueScope === "queue") {
        setQueueItems((prev) => prev.filter((r) => r.id !== editingItem.id));
      } else if (json.item) {
        setQueueItems((prev) =>
          prev.map((r) => (r.id === editingItem.id ? json.item : r))
        );
      }
      setLoadedTabs((prev) => ({ ...prev, logs: false, report: false }));
      setEditingItem(null);
      pushToast(
        action === "PUBLISH"
          ? "Laporan berhasil diterbitkan ke repository publik."
          : "Draf moderasi berhasil diperbarui.",
        "success"
      );
    } catch {
      pushToast("Koneksi gagal saat menyimpan verifikasi.", "error");
    } finally {
      setSavingVerification(false);
    }
  };

  const handleMergeAndPublish = async () => {
    if (!mergingCluster) return;
    const links = parseEvidenceLines();
    if (links.length < 2) {
      pushToast(
        "Minimal 2 tautan bukti kredibel wajib diisi sebelum menggabung dan menerbitkan.",
        "error"
      );
      return;
    }

    setSavingVerification(true);
    try {
      const duplicateIds = mergingCluster.duplicates.map((d) => d.id);
      const res = await fetch("/api/admin/merge", {
        method: "POST",
        headers: adminMutateHeaders(),
        body: JSON.stringify({
          primary_id: mergingCluster.primary.id,
          duplicate_ids: duplicateIds,
          publish_now: true,
          claim_title: editTitle.trim(),
          category_status: editStatus,
          verification_summary: editSummary.trim(),
          evidence_links: links
        })
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Gagal menggabungkan klaster antrean.", "error");
        return;
      }

      const removedIds = new Set([mergingCluster.primary.id, ...duplicateIds]);
      setQueueItems((prev) => prev.filter((i) => !removedIds.has(i.id)));
      setDuplicateClusters((prev) =>
        prev.filter((c) => c.clusterKey !== mergingCluster.clusterKey)
      );
      setLoadedTabs((prev) => ({ ...prev, logs: false, report: false }));
      setMergingCluster(null);
      pushToast(
        "Klaster duplikat (" +
          (duplicateIds.length + 1) +
          " entri) berhasil digabung dan diterbitkan sekaligus.",
        "success"
      );
    } catch {
      pushToast("Koneksi gagal saat menggabungkan klaster.", "error");
    } finally {
      setSavingVerification(false);
    }
  };

  const handleDeleteRepoItem = async (id: number) => {
    try {
      const res = await fetch("/api/admin/verify", {
        method: "POST",
        headers: adminMutateHeaders(),
        body: JSON.stringify({ id, action: "ARCHIVE_DELETE" })
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Gagal menghapus entri.", "error");
        return;
      }
      setQueueItems((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteRepoId(null);
      setLoadedTabs((prev) => ({ ...prev, logs: false }));
      pushToast("Entri spam/antrean berhasil dihapus.", "success");
    } catch {
      pushToast("Gagal menghapus entri antrean.", "error");
    }
  };

  const handleCreatePattern = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPattern(true);
    try {
      const res = await fetch("/api/admin/patterns", {
        method: "POST",
        headers: adminMutateHeaders(),
        body: JSON.stringify({
          keyword_or_pattern: newPatternKeyword.trim(),
          category_type: newPatternType,
          weight_score: Number(newPatternWeight),
          is_active: true
        })
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Gagal menambahkan pola.", "error");
        return;
      }
      setPatterns((prev) => [json.item as HeuristicPatternRecord, ...prev]);
      setNewPatternKeyword("");
      setLoadedTabs((prev) => ({ ...prev, logs: false }));
      pushToast("Pola heuristik baru berhasil ditambahkan.", "success");
    } catch {
      pushToast("Gagal menambahkan pola.", "error");
    } finally {
      setSavingPattern(false);
    }
  };

  const handleTogglePattern = async (pattern: HeuristicPatternRecord) => {
    const nextActive = !pattern.is_active;
    // Optimistic update
    setPatterns((prev) =>
      prev.map((p) =>
        p.id === pattern.id ? { ...p, is_active: nextActive } : p
      )
    );
    try {
      const res = await fetch("/api/admin/patterns", {
        method: "PATCH",
        headers: adminMutateHeaders(),
        body: JSON.stringify({
          id: pattern.id,
          keyword_or_pattern: pattern.keyword_or_pattern,
          category_type: pattern.category_type,
          weight_score: pattern.weight_score,
          is_active: nextActive
        })
      });
      if (!res.ok) {
        setPatterns((prev) =>
          prev.map((p) =>
            p.id === pattern.id ? { ...p, is_active: pattern.is_active } : p
          )
        );
        pushToast("Gagal mengubah status pola.", "error");
        return;
      }
      setLoadedTabs((prev) => ({ ...prev, logs: false }));
      pushToast(
        nextActive ? "Pola diaktifkan kembali." : "Pola dinonaktifkan.",
        "success"
      );
    } catch {
      setPatterns((prev) =>
        prev.map((p) =>
          p.id === pattern.id ? { ...p, is_active: pattern.is_active } : p
        )
      );
      pushToast("Gagal menghubungi server.", "error");
    }
  };

  const handleDeletePattern = async (id: number) => {
    try {
      const res = await fetch("/api/admin/patterns?id=" + id, {
        method: "DELETE",
        headers: adminMutateHeaders()
      });
      if (!res.ok) {
        pushToast("Gagal menghapus pola.", "error");
        return;
      }
      setPatterns((prev) => prev.filter((p) => p.id !== id));
      setLoadedTabs((prev) => ({ ...prev, logs: false }));
      pushToast("Pola berhasil dihapus.", "success");
    } catch {
      pushToast("Gagal menghapus pola.", "error");
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccount(true);
    try {
      const res = await fetch("/api/admin/directory", {
        method: "POST",
        headers: adminMutateHeaders(),
        body: JSON.stringify({
          entity_name: newEntityName.trim(),
          entity_category: newEntityCategory,
          platform: newEntityPlatform,
          official_handle: newEntityHandle.trim(),
          official_url: newEntityUrl.trim(),
          description: newEntityDesc.trim(),
          is_verified: true
        })
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Gagal menambah akun resmi.", "error");
        return;
      }
      setAccounts((prev) => [json.item as OfficialAccountRecord, ...prev]);
      setNewEntityName("");
      setNewEntityHandle("");
      setNewEntityUrl("");
      setNewEntityDesc("");
      setLoadedTabs((prev) => ({ ...prev, logs: false }));
      pushToast("Akun resmi berhasil ditambahkan ke direktori.", "success");
    } catch {
      pushToast("Gagal menambah akun resmi.", "error");
    } finally {
      setSavingAccount(false);
    }
  };

  const handleToggleAccount = async (acc: OfficialAccountRecord) => {
    const nextVal = !acc.is_verified;
    setAccounts((prev) =>
      prev.map((a) => (a.id === acc.id ? { ...a, is_verified: nextVal } : a))
    );
    try {
      const res = await fetch("/api/admin/directory", {
        method: "PATCH",
        headers: adminMutateHeaders(),
        body: JSON.stringify({
          id: acc.id,
          entity_name: acc.entity_name,
          entity_category: acc.entity_category,
          platform: acc.platform,
          official_handle: acc.official_handle,
          official_url: acc.official_url,
          description: acc.description || "",
          is_verified: nextVal
        })
      });
      if (!res.ok) {
        setAccounts((prev) =>
          prev.map((a) =>
            a.id === acc.id ? { ...a, is_verified: acc.is_verified } : a
          )
        );
        pushToast("Gagal memperbarui status akun.", "error");
        return;
      }
      setLoadedTabs((prev) => ({ ...prev, logs: false }));
      pushToast("Status akun resmi diperbarui.", "success");
    } catch {
      pushToast("Gagal memperbarui status akun.", "error");
    }
  };

  const handleReviewReply = async (
    reply: RightOfReplyRecord,
    status: "DITERIMA_DAN_DIKOREKSI" | "DITOLAK"
  ) => {
    const note = (replyNotes[reply.id] || reply.admin_note || "").trim();
    if (note.length < 5) {
      pushToast("Isi catatan resmi redaksi minimal 5 karakter.", "error");
      return;
    }
    try {
      const res = await fetch("/api/admin/replies", {
        method: "PATCH",
        headers: adminMutateHeaders(),
        body: JSON.stringify({
          id: reply.id,
          review_status: status,
          admin_note: note
        })
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Gagal menyimpan tinjauan Hak Jawab.", "error");
        return;
      }
      setReplies((prev) =>
        prev.map((r) =>
          r.id === reply.id
            ? { ...r, review_status: status, admin_note: note }
            : r
        )
      );
      setLoadedTabs((prev) => ({ ...prev, logs: false }));
      pushToast("Keputusan Hak Jawab berhasil disimpan.", "success");
    } catch {
      pushToast("Gagal menghubungi server.", "error");
    }
  };

  const handleResolveBrokenLink = async (report: BrokenLinkReportRecord) => {
    const replacement = (replacementUrls[report.id] || "").trim();
    try {
      const res = await fetch("/api/admin/broken-links", {
        method: "PATCH",
        headers: adminMutateHeaders(),
        body: JSON.stringify({
          id: report.id,
          status: "SELESAI_DIPERBARUI",
          replacement_url: replacement
        })
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(
          json.error || "Gagal memperbarui laporan tautan mati.",
          "error"
        );
        return;
      }
      setBrokenLinks((prev) =>
        prev.map((b) =>
          b.id === report.id ? { ...b, status: "SELESAI_DIPERBARUI" } : b
        )
      );
      setLoadedTabs((prev) => ({ ...prev, logs: false }));
      pushToast(
        replacement
          ? "Tautan bukti diperbarui pada arsip dan ditandai SELESAI_DIPERBARUI."
          : "Laporan tautan mati ditandai SELESAI_DIPERBARUI.",
        "success"
      );
    } catch {
      pushToast("Gagal menghubungi server.", "error");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    pushToast("Sesi verifikator diakhiri.", "info");
    router.push("/admin/login");
    router.refresh();
  };

  const TABS: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "queue", label: "Antrean & Kurasi", icon: Inbox },
    { id: "patterns", label: "Kamus Pola & Domain", icon: SlidersHorizontal },
    { id: "directory", label: "Direktori Resmi", icon: ShieldCheck },
    { id: "feedback", label: "Hak Jawab & Tautan Mati", icon: MessageSquare },
    { id: "report", label: "Laporan Bulanan", icon: BarChart3 },
    { id: "logs", label: "Log Audit", icon: ScrollText }
  ];

  const filteredPatterns = patterns.filter((p) =>
    patternTypeFilter === "ALL" ? true : p.category_type === patternTypeFilter
  );

  return (
    <div className="min-h-screen bg-newsprint text-ink">
      {/* Top Admin Header */}
      <header className="no-print sticky top-0 z-40 bg-paper border-b border-rule">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="Portal Publik TilikFakta">
              <BrandLogo variant="compact" size="sm" />
            </Link>
            <span className="hidden sm:inline-block font-mono text-xs uppercase tracking-wider px-2 py-0.5 bg-editorial text-newsprint">
              Panel Verifikator
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex items-center gap-1.5 font-mono text-xs text-graphite">
              <Activity className="w-3.5 h-3.5 text-editorial" aria-hidden="true" />
              <span>Verifikator: {username}</span>
            </span>
            <Link
              href="/"
              className="editorial-btn-secondary text-xs py-1.5 px-3"
            >
              <span>Portal Publik</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="editorial-btn-secondary text-xs py-1.5 px-3 text-[#991B1B] border-[#991B1B]/40 hover:border-[#991B1B]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* 6 Operational Tabs */}
        <div className="border-t border-rule bg-newsprint/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 overflow-x-auto">
            <nav
              aria-label="Tab operasional admin"
              className="flex items-center gap-1 min-w-max py-1"
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={
                      "inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-mono uppercase tracking-wider border-b-2 transition-colors " +
                      (active
                        ? "border-editorial text-editorial bg-paper font-semibold"
                        : "border-transparent text-graphite hover:text-ink")
                    }
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* ================= TAB 1: MODERATION QUEUE & MERGE QUEUE ================= */}
        {activeTab === "queue" && (
          <section className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="font-serif text-2xl font-bold text-ink">
                  Antrean Moderasi, Trending Hoax Alert &amp; Merge Queue
                </h1>
                <p className="text-xs text-graphite mt-0.5">
                  Kurasi klaim publik, gabungkan klaster duplikat, sisipkan
                  template klarifikasi cepat, dan terbitkan dengan minimal 2
                  tautan bukti.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setQueueScope("queue");
                    fetchQueue("queue", queueSort, queueSearch);
                  }}
                  className={
                    "px-3 py-1.5 text-xs font-mono border " +
                    (queueScope === "queue"
                      ? "bg-ink text-newsprint border-ink"
                      : "bg-paper text-graphite border-rule")
                  }
                >
                  Antrean Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQueueScope("published");
                    fetchQueue("published", queueSort, queueSearch);
                  }}
                  className={
                    "px-3 py-1.5 text-xs font-mono border " +
                    (queueScope === "published"
                      ? "bg-ink text-newsprint border-ink"
                      : "bg-paper text-graphite border-rule")
                  }
                >
                  Arsip Terbit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextSort =
                      queueSort === "trending" ? "latest" : "trending";
                    setQueueSort(nextSort);
                    fetchQueue(queueScope, nextSort, queueSearch);
                  }}
                  className="editorial-btn-secondary text-xs py-1.5 px-3"
                >
                  <Flame className="w-3.5 h-3.5 text-[#991B1B]" aria-hidden="true" />
                  <span>
                    Urutan:{" "}
                    {queueSort === "trending"
                      ? "Prioritas Trending 24 Jam"
                      : "Terbaru"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => fetchQueue(queueScope, queueSort, queueSearch)}
                  className="editorial-btn-secondary text-xs py-1.5 px-2.5"
                  aria-label="Muat ulang antrean"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Trending Hoax Alert Banner */}
            {trendingCount > 0 && (
              <div className="p-4 bg-[#FEE2E2] border-l-4 border-l-[#991B1B] border border-[#991B1B]/30 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm text-[#991B1B]">
                  <Flame className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>
                    <strong>TRENDING HOAX ALERT:</strong> Terdeteksi{" "}
                    {trendingCount} isu dengan lonjakan pengecekan publik dalam
                    24 jam terakhir.
                  </span>
                </div>
              </div>
            )}

            {/* Merge Queue Panel */}
            {queueScope === "queue" && duplicateClusters.length > 0 && (
              <div className="editorial-card border-l-4 border-l-amber p-5 space-y-3">
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider font-semibold text-[#92400E]">
                  <GitMerge className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Deteksi Duplikat Antrean Otomatis (Merge Queue:{" "}
                    {duplicateClusters.length} Klaster)
                  </span>
                </div>
                <div className="space-y-3">
                  {duplicateClusters.map((cluster) => (
                    <div
                      key={cluster.clusterKey}
                      className="p-4 bg-newsprint border border-rule flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                          <span className="px-2 py-0.5 bg-[#FEF3C7] text-[#92400E] border border-[#92400E]/40 font-semibold">
                            {cluster.totalReportsInCluster} Laporan Serupa
                          </span>
                          <span className="text-graphite">
                            Induk: {cluster.primary.report_code}
                          </span>
                          <span className="text-graphite">
                            Duplikat:{" "}
                            {cluster.duplicates
                              .map((d) => d.report_code)
                              .join(", ")}
                          </span>
                        </div>
                        <p className="font-serif text-base font-semibold text-ink">
                          {cluster.primary.claim_title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openMergeEditor(cluster)}
                        className="editorial-btn-primary text-xs py-2 px-3.5 shrink-0"
                      >
                        <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Gabung &amp; Terbitkan Sekaligus</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Search Filter */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchQueue(queueScope, queueSort, queueSearch);
              }}
              className="flex gap-2"
            >
              <input
                type="search"
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                placeholder="Cari kode VLD atau judul klaim di antrean..."
                className="editorial-input max-w-md"
              />
              <button type="submit" className="editorial-btn-secondary text-xs">
                Cari
              </button>
            </form>

            {/* Queue Items List */}
            {queueLoading ? (
              <div className="editorial-card p-10 flex items-center justify-center gap-2 text-graphite text-sm">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Memuat daftar moderasi...</span>
              </div>
            ) : queueItems.length === 0 ? (
              <div className="editorial-card p-10 text-center text-sm text-graphite">
                Tidak ada data pada tampilan{" "}
                {queueScope === "queue" ? "antrean masuk" : "arsip terbit"}.
              </div>
            ) : (
              <div className="space-y-3">
                {queueItems.map((item) => (
                  <article
                    key={item.id}
                    className="editorial-card p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                  >
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <strong className="text-ink">{item.report_code}</strong>
                        <span className="text-graphite">&middot; {item.platform}</span>
                        <span className="px-2 py-0.5 bg-newsprint border border-rule text-ink">
                          Skor Risiko: {item.risk_score}/100
                        </span>
                        <span className="text-graphite">
                          Total Cek: {item.check_count}
                        </span>
                        {item.is_trending && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FEE2E2] text-[#991B1B] border border-[#991B1B] font-semibold">
                            <Flame className="w-3 h-3" aria-hidden="true" />
                            <span>
                              TRENDING 24 JAM ({item.checks_24h} cek)
                            </span>
                          </span>
                        )}
                        <StatusStamp status={item.category_status} size="sm" />
                      </div>

                      <h2 className="font-serif text-lg font-bold text-ink">
                        {item.claim_title}
                      </h2>
                      <p className="text-sm text-graphite leading-relaxed">
                        {item.claim_text}
                      </p>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-graphite">
                        <span>
                          Akun: {item.source_account || "-"}
                        </span>
                        <span>
                          Masuk: {formatJakartaDateTime(item.created_at)}
                        </span>
                        {item.source_url && (
                          <span className="break-all">
                            URL: {item.source_url}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap lg:flex-col gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditorForItem(item)}
                        className="editorial-btn-primary text-xs py-2 px-3.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Kurasi &amp; Verifikasi</span>
                      </button>

                      {confirmDeleteRepoId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteRepoItem(item.id)}
                            className="px-2.5 py-1.5 bg-[#991B1B] text-white text-xs font-mono"
                          >
                            Yakin Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRepoId(null)}
                            className="px-2.5 py-1.5 border border-rule text-xs font-mono bg-paper"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRepoId(item.id)}
                          className="editorial-btn-secondary text-xs py-2 px-3 text-[#991B1B]"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hapus Spam</span>
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Curate / Merge Modal */}
            {(editingItem || mergingCluster) && (
              <div
                role="dialog"
                aria-modal="true"
                className="fixed inset-0 z-50 bg-ink/60 flex items-center justify-center p-4 overflow-y-auto"
              >
                <div className="bg-paper border border-ink w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6 space-y-5 shadow-card">
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-rule">
                    <div>
                      <p className="font-mono text-xs uppercase tracking-wider text-editorial font-semibold">
                        {mergingCluster
                          ? "Gabung Klaster Duplikat & Terbitkan Sekaligus"
                          : "Kurasi & Penguncian Status Final"}
                      </p>
                      <h3 className="font-serif text-xl font-bold text-ink mt-0.5">
                        {mergingCluster
                          ? mergingCluster.primary.report_code +
                            " + " +
                            mergingCluster.duplicates.length +
                            " Duplikat"
                          : editingItem?.report_code}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(null);
                        setMergingCluster(null);
                      }}
                      className="editorial-btn-secondary text-xs py-1 px-2.5"
                    >
                      Tutup
                    </button>
                  </div>

                  {/* Quick Reply Snippets */}
                  <div className="space-y-2 p-3.5 bg-newsprint border border-rule">
                    <p className="font-mono text-[11px] uppercase tracking-wider font-semibold text-ink">
                      Template Klarifikasi Cepat (Quick Reply Snippets)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_REPLY_SNIPPETS.map((snippet) => (
                        <button
                          key={snippet.id}
                          type="button"
                          onClick={() => {
                            setEditStatus(snippet.category);
                            setEditSummary(snippet.template);
                            pushToast(
                              "Template disisipkan. Sesuaikan dengan bukti spesifik.",
                              "info"
                            );
                          }}
                          className="px-2.5 py-1.5 text-xs bg-paper border border-rule hover:border-editorial hover:text-editorial transition-colors"
                        >
                          {snippet.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="block text-xs font-mono uppercase text-ink font-medium">
                        Judul / Ringkasan Klaim
                      </label>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="editorial-input"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-mono uppercase text-ink font-medium">
                        Kategori Status Final (6 Standar Cek Fakta)
                      </label>
                      <select
                        value={editStatus}
                        onChange={(e) =>
                          setEditStatus(e.target.value as CategoryStatus)
                        }
                        className="editorial-input"
                      >
                        {CATEGORY_STATUSES.map((cat) => (
                          <option key={cat} value={cat}>
                            {CATEGORY_META[cat].label} ({cat})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-mono uppercase text-ink font-medium">
                        Ringkasan Verifikasi Redaksi (minimal 20 karakter)
                      </label>
                      <textarea
                        rows={4}
                        value={editSummary}
                        onChange={(e) => setEditSummary(e.target.value)}
                        placeholder="Tuliskan hasil verifikasi berdasarkan bukti primer tanpa memvonis personal..."
                        className="editorial-input"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-mono uppercase text-ink font-medium">
                        Tautan Bukti Kredibel (Wajib minimal 2 URL, 1 baris per
                        tautan)
                      </label>
                      <textarea
                        rows={3}
                        value={editEvidenceText}
                        onChange={(e) => setEditEvidenceText(e.target.value)}
                        placeholder={
                          "https://komdigi.go.id/klarifikasi-contoh\nhttps://www.antaranews.com/cek-fakta/contoh"
                        }
                        className="editorial-input font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-rule flex flex-wrap items-center justify-end gap-2">
                    {mergingCluster ? (
                      <button
                        type="button"
                        disabled={savingVerification}
                        onClick={handleMergeAndPublish}
                        className="editorial-btn-primary"
                      >
                        {savingVerification ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <GitMerge className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>Gabung &amp; Terbitkan ke Repository</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={savingVerification}
                          onClick={() => handleSaveVerification("UPDATE_DRAFT")}
                          className="editorial-btn-secondary"
                        >
                          Simpan Draf
                        </button>
                        <button
                          type="button"
                          disabled={savingVerification}
                          onClick={() => handleSaveVerification("PUBLISH")}
                          className="editorial-btn-primary"
                        >
                          {savingVerification ? (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          )}
                          <span>Terbitkan ke Repository</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ================= TAB 2: HEURISTIC PATTERNS & DOMAIN WHITELIST ================= */}
        {activeTab === "patterns" && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-serif text-2xl font-bold text-ink">
                  Manajemen Kamus Pola &amp; Whitelist Domain
                </h1>
                <p className="text-xs text-graphite mt-0.5">
                  Kelola kata pemicu hoaks, pemendek URL, dan domain resmi
                  rujukan typosquatting beserta bobot skornya.
                </p>
              </div>
              <button
                type="button"
                onClick={fetchPatterns}
                className="editorial-btn-secondary text-xs py-1.5 px-3"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Segarkan</span>
              </button>
            </div>

            <form
              onSubmit={handleCreatePattern}
              className="editorial-card p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              <div className="md:col-span-5 space-y-1">
                <label className="block text-xs font-mono uppercase text-ink">
                  Kata Pemicu / Domain
                </label>
                <input
                  type="text"
                  required
                  value={newPatternKeyword}
                  onChange={(e) => setNewPatternKeyword(e.target.value)}
                  placeholder="Contoh: bantuan langsung cair atau kemendagri.go.id"
                  className="editorial-input"
                />
              </div>
              <div className="md:col-span-3 space-y-1">
                <label className="block text-xs font-mono uppercase text-ink">
                  Tipe Pola
                </label>
                <select
                  value={newPatternType}
                  onChange={(e) =>
                    setNewPatternType(e.target.value as PatternCategoryType)
                  }
                  className="editorial-input"
                >
                  {PATTERN_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="block text-xs font-mono uppercase text-ink">
                  Bobot (0-100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={newPatternWeight}
                  onChange={(e) => setNewPatternWeight(Number(e.target.value))}
                  className="editorial-input font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={savingPattern}
                  className="editorial-btn-primary w-full"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah</span>
                </button>
              </div>
            </form>

            <div className="flex flex-wrap gap-2">
              {["ALL", ...PATTERN_TYPES].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPatternTypeFilter(t)}
                  className={
                    "px-3 py-1.5 text-xs font-mono border " +
                    (patternTypeFilter === t
                      ? "bg-ink text-newsprint border-ink"
                      : "bg-paper text-graphite border-rule")
                  }
                >
                  {t === "ALL" ? "Semua (" + patterns.length + ")" : t}
                </button>
              ))}
            </div>

            {patternsLoading ? (
              <div className="editorial-card p-8 text-center text-sm text-graphite">
                Memuat kamus pola...
              </div>
            ) : (
              <div className="editorial-card overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-newsprint border-b border-rule font-mono text-xs uppercase text-graphite">
                      <th className="p-3">Kata / Domain</th>
                      <th className="p-3">Tipe</th>
                      <th className="p-3">Bobot</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {filteredPatterns.map((p) => (
                      <tr key={p.id}>
                        <td className="p-3 font-mono font-medium text-ink">
                          {p.keyword_or_pattern}
                        </td>
                        <td className="p-3 font-mono text-xs text-graphite">
                          {p.category_type}
                        </td>
                        <td className="p-3 font-mono text-ink">
                          +{p.weight_score}
                        </td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => handleTogglePattern(p)}
                            className={
                              "px-2 py-0.5 text-xs font-mono border " +
                              (p.is_active
                                ? "bg-[#E8F5EE] text-[#0F5132] border-[#0F5132]"
                                : "bg-newsprint text-graphite border-rule")
                            }
                          >
                            {p.is_active ? "AKTIF" : "NONAKTIF"}
                          </button>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeletePattern(p.id)}
                            className="inline-flex items-center gap-1 text-xs font-mono text-[#991B1B] hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ================= TAB 3: OFFICIAL ACCOUNTS DIRECTORY ================= */}
        {activeTab === "directory" && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-serif text-2xl font-bold text-ink">
                  Manajemen Direktori Akun Resmi
                </h1>
                <p className="text-xs text-graphite mt-0.5">
                  Rujukan publik sekaligus basis pencocokan detektor indikasi
                  akun tiruan.
                </p>
              </div>
              <button
                type="button"
                onClick={fetchAccounts}
                className="editorial-btn-secondary text-xs py-1.5 px-3"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Segarkan</span>
              </button>
            </div>

            <form
              onSubmit={handleCreateAccount}
              className="editorial-card p-5 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-mono uppercase text-ink">
                    Nama Instansi / Media
                  </label>
                  <input
                    type="text"
                    required
                    value={newEntityName}
                    onChange={(e) => setNewEntityName(e.target.value)}
                    placeholder="Contoh: BNPB Indonesia"
                    className="editorial-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-mono uppercase text-ink">
                    Kategori
                  </label>
                  <select
                    value={newEntityCategory}
                    onChange={(e) =>
                      setNewEntityCategory(e.target.value as EntityCategory)
                    }
                    className="editorial-input"
                  >
                    {ENTITY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-mono uppercase text-ink">
                    Platform
                  </label>
                  <select
                    value={newEntityPlatform}
                    onChange={(e) =>
                      setNewEntityPlatform(e.target.value as PlatformType)
                    }
                    className="editorial-input"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-mono uppercase text-ink">
                    Handle / Domain Resmi
                  </label>
                  <input
                    type="text"
                    required
                    value={newEntityHandle}
                    onChange={(e) => setNewEntityHandle(e.target.value)}
                    placeholder="@bnpb_indonesia"
                    className="editorial-input font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-mono uppercase text-ink">
                    URL Resmi (https://)
                  </label>
                  <input
                    type="url"
                    required
                    value={newEntityUrl}
                    onChange={(e) => setNewEntityUrl(e.target.value)}
                    placeholder="https://bnpb.go.id"
                    className="editorial-input font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-mono uppercase text-ink">
                    Deskripsi Singkat
                  </label>
                  <input
                    type="text"
                    value={newEntityDesc}
                    onChange={(e) => setNewEntityDesc(e.target.value)}
                    placeholder="Kanal resmi kebencanaan nasional"
                    className="editorial-input"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingAccount}
                className="editorial-btn-primary text-xs"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Simpan Akun Resmi Baru</span>
              </button>
            </form>

            {accountsLoading ? (
              <div className="editorial-card p-8 text-center text-sm text-graphite">
                Memuat direktori akun resmi...
              </div>
            ) : (
              <div className="editorial-card overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-newsprint border-b border-rule font-mono text-xs uppercase text-graphite">
                      <th className="p-3">Instansi</th>
                      <th className="p-3">Kategori</th>
                      <th className="p-3">Platform</th>
                      <th className="p-3">Handle Resmi</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {accounts.map((acc) => (
                      <tr key={acc.id}>
                        <td className="p-3 font-medium text-ink">
                          <div>{acc.entity_name}</div>
                          <a
                            href={acc.official_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono text-[11px] text-editorial hover:underline"
                          >
                            {acc.official_url}
                          </a>
                        </td>
                        <td className="p-3 text-xs text-graphite">
                          {acc.entity_category}
                        </td>
                        <td className="p-3 font-mono text-xs text-ink">
                          {acc.platform}
                        </td>
                        <td className="p-3 font-mono text-xs font-semibold text-ink">
                          {acc.official_handle}
                        </td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => handleToggleAccount(acc)}
                            className={
                              "px-2 py-0.5 text-xs font-mono border " +
                              (acc.is_verified
                                ? "bg-[#E8F5EE] text-[#0F5132] border-[#0F5132]"
                                : "bg-newsprint text-graphite border-rule")
                            }
                          >
                            {acc.is_verified ? "TERVERIFIKASI" : "NONAKTIF"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ================= TAB 4: RIGHT OF REPLY & BROKEN LINK FLAGS ================= */}
        {activeTab === "feedback" && (
          <section className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-serif text-2xl font-bold text-ink">
                  Tinjauan Hak Jawab &amp; Laporan Tautan Mati
                </h1>
                <p className="text-xs text-graphite mt-0.5">
                  Tindak lanjuti klarifikasi pihak terkait serta perbarui tautan
                  bukti yang kedaluwarsa.
                </p>
              </div>
              <button
                type="button"
                onClick={fetchFeedback}
                className="editorial-btn-secondary text-xs py-1.5 px-3"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Segarkan</span>
              </button>
            </div>

            {feedbackLoading ? (
              <div className="editorial-card p-8 text-center text-sm text-graphite">
                Memuat data Hak Jawab dan laporan tautan mati...
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                {/* Sub-panel A: Right of Reply */}
                <div className="space-y-3">
                  <h2 className="font-serif text-xl font-semibold text-ink flex items-center gap-2">
                    <MessageSquare
                      className="w-5 h-5 text-editorial"
                      aria-hidden="true"
                    />
                    <span>Pengajuan Hak Jawab ({replies.length})</span>
                  </h2>
                  {replies.length === 0 ? (
                    <div className="editorial-card p-6 text-sm text-graphite">
                      Belum ada pengajuan Hak Jawab.
                    </div>
                  ) : (
                    replies.map((rep) => (
                      <div
                        key={rep.id}
                        className="editorial-card p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                          <span className="font-semibold text-ink">
                            {rep.report_code} &middot; {rep.sender_name}
                          </span>
                          <span className="px-2 py-0.5 border border-rule bg-newsprint text-ink">
                            {rep.review_status}
                          </span>
                        </div>
                        <p className="text-xs font-mono text-graphite">
                          Kontak: {rep.sender_contact} &middot;{" "}
                          {formatJakartaDateTime(rep.submitted_at)}
                        </p>
                        <p className="text-sm text-ink leading-relaxed bg-newsprint p-3 border border-rule">
                          {rep.clarification_text}
                        </p>
                        <a
                          href={rep.supporting_evidence_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-mono text-editorial hover:underline break-all"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{rep.supporting_evidence_url}</span>
                        </a>
                        <div className="space-y-2 pt-2 border-t border-rule">
                          <input
                            type="text"
                            value={replyNotes[rep.id] ?? rep.admin_note ?? ""}
                            onChange={(e) =>
                              setReplyNotes((prev) => ({
                                ...prev,
                                [rep.id]: e.target.value
                              }))
                            }
                            placeholder="Catatan resmi redaksi..."
                            className="editorial-input text-xs"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleReviewReply(rep, "DITERIMA_DAN_DIKOREKSI")
                              }
                              className="editorial-btn-primary text-xs py-1.5 px-3"
                            >
                              Diterima &amp; Dikoreksi
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewReply(rep, "DITOLAK")}
                              className="editorial-btn-secondary text-xs py-1.5 px-3 text-[#991B1B]"
                            >
                              Tolak dengan Catatan
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Sub-panel B: Broken Link Reports */}
                <div className="space-y-3">
                  <h2 className="font-serif text-xl font-semibold text-ink flex items-center gap-2">
                    <Link2Off
                      className="w-5 h-5 text-[#92400E]"
                      aria-hidden="true"
                    />
                    <span>Laporan Tautan Mati ({brokenLinks.length})</span>
                  </h2>
                  {brokenLinks.length === 0 ? (
                    <div className="editorial-card p-6 text-sm text-graphite">
                      Tidak ada laporan tautan mati.
                    </div>
                  ) : (
                    brokenLinks.map((brk) => (
                      <div
                        key={brk.id}
                        className="editorial-card p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                          <span className="font-semibold text-ink">
                            {brk.report_code}
                          </span>
                          <span
                            className={
                              "px-2 py-0.5 border " +
                              (brk.status === "SELESAI_DIPERBARUI"
                                ? "bg-[#E8F5EE] text-[#0F5132] border-[#0F5132]"
                                : "bg-[#FEF3C7] text-[#92400E] border-[#92400E]")
                            }
                          >
                            {brk.status}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-ink">
                          {brk.claim_title}
                        </p>
                        <div className="p-2.5 bg-[#FEE2E2]/40 border border-[#991B1B]/30 text-xs font-mono text-[#991B1B] break-all">
                          Tautan dilaporkan mati: {brk.broken_url}
                        </div>
                        {brk.visitor_note && (
                          <p className="text-xs text-graphite">
                            Catatan pengunjung: {brk.visitor_note}
                          </p>
                        )}
                        <p className="text-[11px] font-mono text-graphite">
                          Dilaporkan: {formatJakartaDateTime(brk.reported_at)}
                        </p>
                        <div className="space-y-2 pt-2 border-t border-rule">
                          <input
                            type="url"
                            value={replacementUrls[brk.id] ?? ""}
                            onChange={(e) =>
                              setReplacementUrls((prev) => ({
                                ...prev,
                                [brk.id]: e.target.value
                              }))
                            }
                            placeholder="URL bukti pengganti (opsional, https://...)"
                            className="editorial-input text-xs font-mono"
                          />
                          <button
                            type="button"
                            onClick={() => handleResolveBrokenLink(brk)}
                            className="editorial-btn-primary text-xs py-1.5 px-3"
                          >
                            Perbarui &amp; Tandai SELESAI_DIPERBARUI
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* ================= TAB 5: MONTHLY TRANSPARENCY REPORT & EXPORT ================= */}
        {activeTab === "report" && (
          <section className="space-y-6">
            <div className="no-print flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h1 className="font-serif text-2xl font-bold text-ink">
                  Laporan Transparansi Bulanan &amp; Ekspor Redaksi
                </h1>
                <p className="text-xs text-graphite mt-0.5">
                  Rekap analitik zona waktu Asia/Jakarta, ekspor CSV aman dari
                  formula injection, dan tampilan cetak resmi.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={reportMonth}
                  onChange={(e) => {
                    const m = Number(e.target.value);
                    setReportMonth(m);
                    fetchMonthlyReport(m, reportYear);
                  }}
                  aria-label="Pilih bulan laporan"
                  className="editorial-input w-36 text-xs"
                >
                  {[
                    "Januari",
                    "Februari",
                    "Maret",
                    "April",
                    "Mei",
                    "Juni",
                    "Juli",
                    "Agustus",
                    "September",
                    "Oktober",
                    "November",
                    "Desember"
                  ].map((name, idx) => (
                    <option key={name} value={idx + 1}>
                      {name}
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  min={2024}
                  max={2035}
                  value={reportYear}
                  onChange={(e) => {
                    const y = Number(e.target.value);
                    setReportYear(y);
                    if (y >= 2020) fetchMonthlyReport(reportMonth, y);
                  }}
                  aria-label="Tahun laporan"
                  className="editorial-input w-24 text-xs font-mono"
                />

                <a
                  href={
                    "/api/admin/report?month=" +
                    reportMonth +
                    "&year=" +
                    reportYear +
                    "&format=csv"
                  }
                  className="editorial-btn-primary text-xs py-2 px-3.5"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unduh CSV Rekap Bulanan</span>
                </a>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="editorial-btn-secondary text-xs py-2 px-3.5"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cetak Laporan Redaksi</span>
                </button>
              </div>
            </div>

            {reportLoading || !reportData ? (
              <div className="editorial-card p-10 text-center text-sm text-graphite">
                Menyusun rekap transparansi bulanan...
              </div>
            ) : (
              <div className="space-y-6">
                {/* Print Header */}
                <div className="editorial-card border-t-4 border-t-editorial p-6 space-y-2 print-break-avoid">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <BrandLogo variant="full" size="sm" />
                    <span className="font-mono text-xs text-graphite">
                      Periode {String(reportData.period.month).padStart(2, "0")}/
                      {reportData.period.year} ({reportData.period.timezone})
                    </span>
                  </div>
                  <h2 className="font-serif text-2xl font-bold text-ink pt-2">
                    Laporan Transparansi Verifikasi Bulanan TilikFakta
                  </h2>
                  <p className="font-mono text-xs text-graphite">
                    Dicetak / Dihasilkan pada:{" "}
                    {reportData.period.generated_at_wib}
                  </p>
                </div>

                {/* KPI Grid (2-4 columns, never 1-col vertical stack) */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print-break-avoid">
                  <div className="editorial-card p-4">
                    <p className="font-mono text-[11px] uppercase text-graphite">
                      Klaim Tercatat
                    </p>
                    <p className="font-mono text-2xl font-bold text-ink mt-1">
                      {reportData.summary.total_claims_recorded}
                    </p>
                  </div>
                  <div className="editorial-card p-4">
                    <p className="font-mono text-[11px] uppercase text-graphite">
                      Total Pengecekan Publik
                    </p>
                    <p className="font-mono text-2xl font-bold text-ink mt-1">
                      {reportData.summary.total_user_checks}
                    </p>
                  </div>
                  <div className="editorial-card p-4">
                    <p className="font-mono text-[11px] uppercase text-graphite">
                      Dipublikasikan
                    </p>
                    <p className="font-mono text-2xl font-bold text-editorial mt-1">
                      {reportData.summary.total_published}
                    </p>
                  </div>
                  <div className="editorial-card p-4">
                    <p className="font-mono text-[11px] uppercase text-graphite">
                      Rata-Rata Waktu Verifikasi
                    </p>
                    <p className="font-mono text-2xl font-bold text-ink mt-1">
                      {reportData.summary.avg_verification_hours} jam
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print-break-avoid">
                  {/* 6 Categories Distribution */}
                  <div className="editorial-card p-5 space-y-3">
                    <h3 className="font-serif text-lg font-semibold text-ink border-b border-rule pb-2">
                      Distribusi per 6 Kategori Status
                    </h3>
                    <div className="space-y-2.5">
                      {CATEGORY_STATUSES.map((cat) => {
                        const count =
                          reportData.category_distribution[cat] || 0;
                        const maxVal = Math.max(
                          1,
                          ...Object.values(reportData.category_distribution)
                        );
                        const pct = Math.round((count / maxVal) * 100);
                        return (
                          <div key={cat} className="space-y-1">
                            <div className="flex justify-between text-xs font-mono">
                              <span className="text-ink">
                                {CATEGORY_META[cat].label}
                              </span>
                              <span className="font-semibold text-ink">
                                {count}
                              </span>
                            </div>
                            <div className="h-2 bg-newsprint border border-rule">
                              <div
                                className="h-full bg-editorial"
                                style={{ width: pct + "%" }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Platform & Top Triggers */}
                  <div className="space-y-6">
                    <div className="editorial-card p-5 space-y-3">
                      <h3 className="font-serif text-lg font-semibold text-ink border-b border-rule pb-2">
                        Distribusi per Platform
                      </h3>
                      {reportData.platform_distribution.length === 0 ? (
                        <p className="text-xs text-graphite">
                          Belum ada data pada periode ini.
                        </p>
                      ) : (
                        <ul className="space-y-1.5 text-sm">
                          {reportData.platform_distribution.map((row) => (
                            <li
                              key={row.platform}
                              className="flex justify-between font-mono text-xs py-1 border-b border-rule/60 last:border-b-0"
                            >
                              <span>{row.platform}</span>
                              <strong>{row.count}</strong>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="editorial-card p-5 space-y-3">
                      <h3 className="font-serif text-lg font-semibold text-ink border-b border-rule pb-2">
                        Pola Pemicu Terbanyak
                      </h3>
                      {reportData.top_triggers.length === 0 ? (
                        <p className="text-xs text-graphite">
                          Belum ada pemicu tercatat pada periode ini.
                        </p>
                      ) : (
                        <ul className="space-y-1.5 text-xs">
                          {reportData.top_triggers.map((t) => (
                            <li
                              key={t.label}
                              className="flex items-start justify-between gap-2 py-1 border-b border-rule/60 last:border-b-0"
                            >
                              <span className="text-ink flex items-center gap-1.5">
                                <AlertTriangle
                                  className="w-3.5 h-3.5 text-[#92400E] shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{t.label}</span>
                              </span>
                              <span className="font-mono font-semibold text-ink">
                                {t.count}x
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ================= TAB 6: READ-ONLY SECURITY AUDIT LOGS ================= */}
        {activeTab === "logs" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-serif text-2xl font-bold text-ink">
                  Log Audit Keamanan Admin (Read-Only)
                </h1>
                <p className="text-xs text-graphite mt-0.5">
                  Catatan permanen seluruh tindakan verifikasi, penggabungan
                  antrean, pembaruan tautan mati, manajemen direktori, dan
                  ekspor laporan.
                </p>
              </div>
              <button
                type="button"
                onClick={fetchAuditLogs}
                className="editorial-btn-secondary text-xs py-1.5 px-3"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Segarkan Log</span>
              </button>
            </div>

            {logsLoading ? (
              <div className="editorial-card p-8 text-center text-sm text-graphite">
                Memuat log audit keamanan...
              </div>
            ) : (
              <div className="editorial-card overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-newsprint border-b border-rule font-mono uppercase text-graphite">
                      <th className="p-3">Waktu (WIB)</th>
                      <th className="p-3">Aksi</th>
                      <th className="p-3">Entitas &amp; Target</th>
                      <th className="p-3">Rincian Aktivitas</th>
                      <th className="p-3">Hash IP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="p-3 font-mono whitespace-nowrap text-graphite">
                          {formatJakartaDateTime(log.created_at)}
                        </td>
                        <td className="p-3 font-mono font-semibold text-ink whitespace-nowrap">
                          {log.action_type}
                        </td>
                        <td className="p-3 font-mono text-graphite">
                          {log.target_entity} ({log.target_id})
                        </td>
                        <td className="p-3 text-ink leading-relaxed">
                          {log.action_detail}
                        </td>
                        <td className="p-3 font-mono text-graphite">
                          {log.ip_hash || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

