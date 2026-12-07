"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Download,
  ExternalLink,
  Flame,
  Gavel,
  GitMerge,
  Inbox,
  Link2Off,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  X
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

const TAB_TITLES: Record<AdminTab, string> = {
  queue: "Antrean Moderasi & Kurasi",
  patterns: "Kamus Pola & Whitelist Domain",
  directory: "Direktori Akun Resmi",
  feedback: "Hak Jawab & Tautan Mati",
  report: "Laporan Transparansi Bulanan",
  logs: "Log Audit Keamanan Admin"
};

const STATUS_DOT_MAP: Record<CategoryStatus, string> = {
  TERVERIFIKASI: "bg-status-verified-text",
  KONTEKS_KELIRU: "bg-status-misleading-text",
  MENYESATKAN: "bg-status-misleading-text",
  MANIPULASI: "bg-status-manipulated-text",
  SATIRE: "bg-status-satire-text",
  BELUM_TERVERIFIKASI: "bg-slateink"
};

const STATUS_ACTIVE_CARD_MAP: Record<CategoryStatus, string> = {
  TERVERIFIKASI:
    "bg-status-verified-bg border-2 border-status-verified-text text-status-verified-text font-semibold",
  KONTEKS_KELIRU:
    "bg-status-misleading-bg border-2 border-status-misleading-text text-status-misleading-text font-semibold",
  MENYESATKAN:
    "bg-status-misleading-bg border-2 border-status-misleading-text text-status-misleading-text font-semibold",
  MANIPULASI:
    "bg-status-manipulated-bg border-2 border-status-manipulated-text text-status-manipulated-text font-semibold",
  SATIRE:
    "bg-status-satire-bg border-2 border-status-satire-text text-status-satire-text font-semibold",
  BELUM_TERVERIFIKASI:
    "bg-cobalt-tint border-2 border-cobalt text-cobalt font-semibold"
};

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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loadedTabs, setLoadedTabs] = useState<Record<AdminTab, boolean>>({
    queue: false,
    patterns: false,
    directory: false,
    feedback: false,
    report: false,
    logs: false
  });

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // TAB 1: Moderation Queue & Split-Pane Inspector
  const [queueScope, setQueueScope] = useState<"queue" | "published">("queue");
  const [queueSort, setQueueSort] = useState<"trending" | "latest">("trending");
  const [queuePlatformFilter, setQueuePlatformFilter] = useState<string>("ALL");
  const [queueSearch, setQueueSearch] = useState("");
  const [queueItems, setQueueItems] = useState<RepositoryRecord[]>([]);
  const [queueBadgeCount, setQueueBadgeCount] = useState<number>(0);
  const [duplicateClusters, setDuplicateClusters] = useState<DuplicateCluster[]>(
    []
  );
  const [trendingCount, setTrendingCount] = useState(0);
  const [queueLoading, setQueueLoading] = useState(false);

  // Right-pane Inspector state
  const [selectedItem, setSelectedItem] = useState<RepositoryRecord | null>(
    null
  );
  const [mergingCluster, setMergingCluster] = useState<DuplicateCluster | null>(
    null
  );
  const [editTitle, setEditTitle] = useState("");
  const [editStatus, setEditStatus] =
    useState<CategoryStatus>("TERVERIFIKASI");
  const [editSummary, setEditSummary] = useState("");
  const [evidenceInputs, setEvidenceInputs] = useState<string[]>(["", ""]);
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

  const loadItemIntoInspector = useCallback((item: RepositoryRecord | null) => {
    setMergingCluster(null);
    setConfirmDeleteRepoId(null);
    setSelectedItem(item);
    if (!item) {
      setEditTitle("");
      setEditStatus("TERVERIFIKASI");
      setEditSummary("");
      setEvidenceInputs(["", ""]);
      return;
    }
    setEditTitle(item.claim_title);
    setEditStatus(
      item.category_status === "BELUM_TERVERIFIKASI"
        ? item.risk_score >= 70
          ? "MANIPULASI"
          : "MENYESATKAN"
        : item.category_status
    );
    setEditSummary(item.verification_summary || "");
    const links = item.evidence_links.length > 0 ? [...item.evidence_links] : [];
    while (links.length < 2) links.push("");
    setEvidenceInputs(links);
  }, []);

  const loadClusterIntoInspector = useCallback((cluster: DuplicateCluster) => {
    setSelectedItem(null);
    setConfirmDeleteRepoId(null);
    setMergingCluster(cluster);
    setEditTitle(cluster.primary.claim_title);
    setEditStatus("MANIPULASI");
    setEditSummary(cluster.primary.verification_summary || "");
    const links =
      cluster.primary.evidence_links.length > 0
        ? [...cluster.primary.evidence_links]
        : [];
    while (links.length < 2) links.push("");
    setEvidenceInputs(links);
  }, []);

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
        const res = await fetch("/api/admin/verify?" + params.toString(), {
          cache: "no-store"
        });
        if (res.status === 401) {
          router.push("/admin/login");
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          pushToast(json.error || "Gagal memuat antrean moderasi.", "error");
          return;
        }
        const items = (json.items || []) as RepositoryRecord[];
        setQueueItems(items);
        if (scope === "queue") {
          setQueueBadgeCount(Number(json.total ?? items.length));
        }
        setDuplicateClusters(
          (json.duplicate_clusters || []) as DuplicateCluster[]
        );
        setTrendingCount(Number(json.trending_count ?? 0));
        setLoadedTabs((prev) => ({ ...prev, queue: true }));

        // Auto-select first queue item in the right inspector pane
        if (items.length > 0) {
          loadItemIntoInspector(items[0]);
        } else {
          loadItemIntoInspector(null);
        }
      } catch {
        pushToast("Gagal terhubung saat memuat antrean.", "error");
      } finally {
        setQueueLoading(false);
      }
    },
    [queueScope, queueSort, queueSearch, pushToast, router, loadItemIntoInspector]
  );

  const fetchPatterns = useCallback(async () => {
    setPatternsLoading(true);
    try {
      const res = await fetch("/api/admin/patterns", { cache: "no-store" });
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
      const res = await fetch("/api/admin/directory", { cache: "no-store" });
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
        fetch("/api/admin/replies", { cache: "no-store" }),
        fetch("/api/admin/broken-links", { cache: "no-store" })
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
        const res = await fetch("/api/admin/report?" + params.toString(), {
          cache: "no-store"
        });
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
      const res = await fetch("/api/admin/logs?limit=50&offset=0", {
        cache: "no-store"
      });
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

  // Cmd+K / Ctrl+K shortcut to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Load feedback count passively alongside queue on initial mount so sidebar badge is accurate
  useEffect(() => {
    if (activeTab === "queue" && !loadedTabs.queue) {
      fetchQueue();
      if (!loadedTabs.feedback) fetchFeedback();
    }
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

  const getCleanEvidenceLinks = (): string[] =>
    evidenceInputs.map((s) => s.trim()).filter(Boolean);

  const handleSaveVerification = async (
    action: "PUBLISH" | "UPDATE_DRAFT"
  ) => {
    if (!selectedItem) return;
    const links = getCleanEvidenceLinks();
    if (action === "PUBLISH" && links.length < 2) {
      pushToast(
        "Wajib mengisi minimal 2 tautan bukti kredibel (http/https) sebelum menerbitkan laporan.",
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
          id: selectedItem.id,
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

      if (action === "PUBLISH" && queueScope === "queue") {
        const remaining = queueItems.filter((r) => r.id !== selectedItem.id);
        setQueueItems(remaining);
        setQueueBadgeCount((c) => Math.max(0, c - 1));
        loadItemIntoInspector(remaining[0] || null);
      } else if (json.item) {
        const updated = json.item as RepositoryRecord;
        setQueueItems((prev) =>
          prev.map((r) => (r.id === selectedItem.id ? updated : r))
        );
        loadItemIntoInspector(updated);
      }
      setLoadedTabs((prev) => ({ ...prev, logs: false, report: false }));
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
    const links = getCleanEvidenceLinks();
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
      const remaining = queueItems.filter((i) => !removedIds.has(i.id));
      setQueueItems(remaining);
      setQueueBadgeCount((c) => Math.max(0, c - removedIds.size));
      setDuplicateClusters((prev) =>
        prev.filter((c) => c.clusterKey !== mergingCluster.clusterKey)
      );
      setLoadedTabs((prev) => ({ ...prev, logs: false, report: false }));
      loadItemIntoInspector(remaining[0] || null);
      pushToast(
        "Klaster duplikat (" +
          removedIds.size +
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
      const remaining = queueItems.filter((item) => item.id !== id);
      setQueueItems(remaining);
      if (queueScope === "queue") {
        setQueueBadgeCount((c) => Math.max(0, c - 1));
      }
      setConfirmDeleteRepoId(null);
      loadItemIntoInspector(remaining[0] || null);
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

  const openFeedbackCount =
    replies.filter((r) => r.review_status === "MENUNGGU").length +
    brokenLinks.filter((b) => b.status === "TERBUKA").length;

  const visibleQueueItems = queueItems.filter((item) =>
    queuePlatformFilter === "ALL" ? true : item.platform === queuePlatformFilter
  );

  const filteredPatterns = patterns.filter((p) =>
    patternTypeFilter === "ALL" ? true : p.category_type === patternTypeFilter
  );

  const activeInspectorRecord = mergingCluster
    ? mergingCluster.primary
    : selectedItem;

  const NAV_MENU: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: "cobalt" | "neutral";
  }> = [
    {
      id: "queue",
      label: "Antrean & Kurasi",
      icon: Inbox,
      badge: queueBadgeCount,
      badgeTone: "cobalt"
    },
    {
      id: "patterns",
      label: "Kamus Pola & Domain",
      icon: SlidersHorizontal
    },
    {
      id: "directory",
      label: "Direktori Akun Resmi",
      icon: ShieldCheck
    },
    {
      id: "feedback",
      label: "Hak Jawab & Tautan Mati",
      icon: Gavel,
      badge: openFeedbackCount > 0 ? openFeedbackCount : undefined,
      badgeTone: "neutral"
    },
    {
      id: "report",
      label: "Laporan Bulanan",
      icon: BarChart3
    },
    {
      id: "logs",
      label: "Log Audit Keamanan",
      icon: Shield
    }
  ];

  const triggerPillStyle = (type: string): string => {
    if (type === "TYPOSQUATTING" || type === "KONTEKS_BERBEDA") {
      return "bg-status-manipulated-bg text-status-manipulated-text border-status-manipulated-border";
    }
    if (type === "AKUN_TIRUAN") {
      return "bg-cobalt-tint text-cobalt border-cobalt-border";
    }
    return "bg-status-misleading-bg text-status-misleading-text border-status-misleading-border";
  };

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between p-3 bg-card">
      <div className="flex flex-col gap-6">
        {/* Top Brand Header */}
        <div className="flex items-center justify-between gap-2 px-2 pt-1">
          <Link href="/" className="flex items-center">
            <BrandLogo variant="compact" size="sm" />
          </Link>
          <span className="px-2 py-0.5 rounded-md bg-cobalt-tint border border-cobalt-border font-mono text-[11px] font-medium text-cobalt">
            STUDIO
          </span>
        </div>

        {/* 6 Rounded-10px Navigation Pill Items */}
        <nav aria-label="Menu Studio Verifikator" className="flex flex-col gap-1">
          {NAV_MENU.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={
                  "w-full flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-control text-xs font-sans transition-colors text-left " +
                  (active
                    ? "bg-cobalt-tint text-cobalt font-semibold"
                    : "text-slateink hover:text-obsidian hover:bg-canvas font-medium")
                }
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === "number" && (
                  <span
                    className={
                      "px-1.5 py-0.5 rounded-full font-mono text-[11px] tabular-nums shrink-0 " +
                      (item.badgeTone === "cobalt"
                        ? "bg-cobalt text-card"
                        : "bg-canvas border border-line text-obsidian")
                    }
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Sidebar Profile Card */}
      <div className="p-3 rounded-queue bg-canvas border border-line flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-obsidian text-card flex items-center justify-center font-mono text-xs font-semibold shrink-0 uppercase">
            {username.slice(0, 1) || "V"}
          </span>
          <div className="flex flex-col min-w-0">
            <span className="font-sans text-xs font-semibold text-obsidian truncate">
              {username}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-status-verified-text">
              <span
                className="w-1.5 h-1.5 rounded-full bg-status-verified-text"
                aria-hidden="true"
              />
              <span>Sesi Aman</span>
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            href="/"
            className="flex-1 px-2 py-1.5 rounded-lg bg-card border border-line text-center font-sans text-xs font-medium text-obsidian hover:border-line-strong transition-colors"
          >
            Portal Publik
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-card border border-line font-sans text-xs font-medium text-slateink hover:text-status-manipulated-text hover:border-status-manipulated-border transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas text-obsidian">
      {/* 1. Fixed Left Navigation Sidebar (Desktop 240px) */}
      <aside className="no-print hidden lg:block w-[240px] shrink-0 border-r border-line bg-card sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Collapsible Sidebar Drawer */}
      {sidebarOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-obsidian/50 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 w-[260px] max-w-[85vw] h-full bg-card border-r border-line shadow-card">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Tutup sidebar studio"
              className="absolute top-3 right-3 w-8 h-8 rounded-lg border border-line bg-card flex items-center justify-center text-obsidian"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* 2. Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col bg-canvas">
        {/* Sticky Top Bar */}
        <header className="no-print sticky top-0 z-20 min-h-16 px-4 sm:px-6 py-2.5 bg-card/95 backdrop-blur-sm border-b border-line flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu studio"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-control border border-line bg-card text-obsidian hover:border-line-strong"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="font-mono text-xs text-slateink hidden sm:inline">
              Studio
            </span>
            <span className="font-mono text-xs text-slateink hidden sm:inline" aria-hidden="true">
              /
            </span>
            <h1 className="font-sans text-base sm:text-lg font-bold tracking-tight text-obsidian">
              {TAB_TITLES[activeTab]}
            </h1>
          </div>

          {activeTab === "queue" && (
            <div className="flex items-center gap-2.5 flex-wrap">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  fetchQueue(queueScope, queueSort, queueSearch);
                }}
                className="relative w-56 sm:w-64"
              >
                <Search
                  className="w-4 h-4 text-slateink absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  placeholder="Cmd+K Cari kode VLD / klaim..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-control bg-canvas border border-line text-xs text-obsidian placeholder:text-slateink/70 focus:bg-card focus:border-cobalt focus:ring-1 focus:ring-cobalt focus:outline-none"
                />
              </form>

              {/* Segmented View Toggle */}
              <div
                className="inline-flex p-1 rounded-control bg-canvas border border-line"
                role="tablist"
                aria-label="Tampilan antrean"
              >
                <button
                  type="button"
                  onClick={() => {
                    setQueueScope("queue");
                    fetchQueue("queue", queueSort, queueSearch);
                  }}
                  className={
                    "px-3 py-1 rounded-lg font-sans text-xs transition-colors " +
                    (queueScope === "queue"
                      ? "bg-card border border-line font-semibold text-obsidian shadow-sm"
                      : "text-slateink hover:text-obsidian")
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
                    "px-3 py-1 rounded-lg font-sans text-xs transition-colors " +
                    (queueScope === "published"
                      ? "bg-card border border-line font-semibold text-obsidian shadow-sm"
                      : "text-slateink hover:text-obsidian")
                  }
                >
                  Arsip Terbit
                </button>
              </div>
            </div>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6">
          {/* ================= TAB 1: SPLIT-PANE TRIAGE STUDIO ================= */}
          {activeTab === "queue" && (
            <div className="space-y-4">
              {/* Trending Hoax Alert Banner */}
              {trendingCount > 0 && (
                <div className="px-4 py-3 rounded-queue bg-status-manipulated-bg border border-status-manipulated-border flex flex-wrap items-center justify-between gap-2 text-xs text-status-manipulated-text">
                  <div className="flex items-center gap-2 font-medium">
                    <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      <strong>TRENDING HOAX ALERT:</strong> Terdeteksi{" "}
                      {trendingCount} isu dengan lonjakan pengecekan dalam 24
                      jam terakhir.
                    </span>
                  </div>
                </div>
              )}

              {/* Merge Queue Alert Bar (if duplicates clustered) */}
              {queueScope === "queue" && duplicateClusters.length > 0 && (
                <div className="p-4 rounded-queue bg-status-misleading-bg border border-status-misleading-border space-y-2.5">
                  <div className="flex items-center gap-2 font-mono text-xs uppercase font-semibold text-status-misleading-text">
                    <GitMerge className="w-4 h-4" aria-hidden="true" />
                    <span>
                      Merge Queue: {duplicateClusters.length} Klaster Duplikat
                      Terdeteksi
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {duplicateClusters.map((cluster) => (
                      <div
                        key={cluster.clusterKey}
                        className="p-3 rounded-control bg-card border border-status-misleading-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                            <span className="px-2 py-0.5 rounded-full bg-status-misleading-bg text-status-misleading-text font-semibold">
                              {cluster.totalReportsInCluster} Laporan Serupa
                            </span>
                            <span className="text-slateink">
                              Induk: {cluster.primary.report_code} &middot;
                              Duplikat:{" "}
                              {cluster.duplicates
                                .map((d) => d.report_code)
                                .join(", ")}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-obsidian truncate">
                            {cluster.primary.claim_title}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => loadClusterIntoInspector(cluster)}
                          className="editorial-btn-primary text-xs py-1.5 px-3 shrink-0"
                        >
                          <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Buka di Inspektor &amp; Gabung</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Split-Pane Grid: 5-col Queue List + 7-col Sticky Curation Inspector */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT QUEUE LIST (5 columns) */}
                <section
                  aria-label="Daftar Antrean Klaim"
                  className="lg:col-span-5 flex flex-col gap-3"
                >
                  {/* Sort & Platform Pill Bar */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          const nextSort =
                            queueSort === "trending" ? "latest" : "trending";
                          setQueueSort(nextSort);
                          fetchQueue(queueScope, nextSort, queueSearch);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-line font-sans text-xs font-medium text-obsidian hover:border-line-strong transition-colors"
                      >
                        <TrendingUp
                          className="w-3.5 h-3.5 text-cobalt"
                          aria-hidden="true"
                        />
                        <span>
                          {queueSort === "trending"
                            ? "Prioritas Trending 24J"
                            : "Urutan Terbaru"}
                        </span>
                      </button>

                      <select
                        value={queuePlatformFilter}
                        onChange={(e) => setQueuePlatformFilter(e.target.value)}
                        aria-label="Filter platform antrean"
                        className="px-3 py-1.5 rounded-full bg-card border border-line font-sans text-xs text-slateink focus:border-cobalt focus:outline-none"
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
                          fetchQueue(queueScope, queueSort, queueSearch)
                        }
                        aria-label="Segarkan antrean"
                        className="w-8 h-8 rounded-full bg-card border border-line inline-flex items-center justify-center text-slateink hover:text-obsidian hover:border-line-strong"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <span className="font-mono text-xs text-slateink tabular-nums">
                      {visibleQueueItems.length} item
                    </span>
                  </div>

                  {/* Stacked Queue Cards */}
                  {queueLoading ? (
                    <div className="bg-card border border-line rounded-queue p-8 flex items-center justify-center gap-2 text-xs text-slateink">
                      <Loader2 className="w-4 h-4 animate-spin text-cobalt" aria-hidden="true" />
                      <span>Memuat daftar moderasi...</span>
                    </div>
                  ) : visibleQueueItems.length === 0 ? (
                    <div className="bg-card border border-line rounded-queue p-8 text-center space-y-1">
                      <p className="text-sm font-semibold text-obsidian">
                        Tidak ada item di{" "}
                        {queueScope === "queue"
                          ? "Antrean Masuk"
                          : "Arsip Terbit"}
                        .
                      </p>
                      <p className="text-xs text-slateink">
                        Coba ubah filter platform atau segarkan daftar.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {visibleQueueItems.map((item) => {
                        const isSelected =
                          !mergingCluster && selectedItem?.id === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => loadItemIntoInspector(item)}
                            className={
                              "text-left w-full p-4 rounded-queue bg-card flex flex-col gap-2.5 transition-all " +
                              (isSelected
                                ? "border-2 border-cobalt shadow-ambient"
                                : "border border-line hover:border-line-strong")
                            }
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span
                                className={
                                  "font-mono text-xs tabular-nums " +
                                  (isSelected
                                    ? "text-obsidian font-semibold"
                                    : "text-slateink")
                                }
                              >
                                {item.report_code}
                              </span>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {item.is_trending && (
                                  <span className="px-2 py-0.5 rounded-full bg-status-misleading-bg text-status-misleading-text border border-status-misleading-border font-mono text-[11px] font-medium tabular-nums">
                                    TRENDING &middot; {item.checks_24h || item.check_count} CEK
                                  </span>
                                )}
                                {queueScope === "published" ? (
                                  <StatusStamp
                                    status={item.category_status}
                                    size="sm"
                                  />
                                ) : (
                                  <span
                                    className={
                                      "px-2 py-0.5 rounded-full border font-mono text-[11px] tabular-nums " +
                                      (item.risk_score >= 70
                                        ? "bg-status-manipulated-bg text-status-manipulated-text border-status-manipulated-border"
                                        : item.risk_score >= 40
                                        ? "bg-status-misleading-bg text-status-misleading-text border-status-misleading-border"
                                        : "bg-canvas text-slateink border-line")
                                    }
                                  >
                                    Risiko {item.risk_score}/100
                                  </span>
                                )}
                              </div>
                            </div>

                            <h2 className="font-sans text-[15px] leading-[21px] font-semibold text-obsidian line-clamp-2 text-pretty">
                              {item.claim_title}
                            </h2>

                            <span className="font-mono text-xs text-slateink tabular-nums">
                              {item.platform} &middot;{" "}
                              {formatJakartaDateTime(item.created_at)} &middot;{" "}
                              {item.check_count} cek
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* RIGHT CURATION WORKBENCH CARD (7 columns, sticky) */}
                <section
                  aria-label="Inspektor Kurasi Klaim"
                  className="lg:col-span-7 bg-card border border-line rounded-card p-5 sm:p-6 shadow-ambient lg:sticky lg:top-[84px] flex flex-col gap-5"
                >
                  {!activeInspectorRecord ? (
                    <div className="py-16 text-center space-y-2">
                      <Inbox
                        className="w-8 h-8 text-line-strong mx-auto"
                        aria-hidden="true"
                      />
                      <p className="text-sm font-semibold text-obsidian">
                        Pilih klaim dari daftar di sebelah kiri
                      </p>
                      <p className="text-xs text-slateink">
                        Detail sinyal forensik, pemilih 6 kategori status, dan
                        penyusun tautan bukti akan tampil di panel ini.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Inspector Header */}
                      <div className="flex items-center justify-between gap-3 pb-4 border-b border-line flex-wrap">
                        <div className="space-y-0.5">
                          <span className="font-mono text-xs font-semibold text-obsidian uppercase tracking-wider tabular-nums">
                            {mergingCluster
                              ? "MERGE QUEUE · " +
                                mergingCluster.primary.report_code +
                                " (+" +
                                mergingCluster.duplicates.length +
                                " DUPLIKAT)"
                              : "INSPEKTOR KLAIM · " +
                                activeInspectorRecord.report_code}
                          </span>
                          <p className="font-mono text-[11px] text-slateink">
                            Platform: {activeInspectorRecord.platform} &middot;
                            Akun: {activeInspectorRecord.source_account || "-"}
                          </p>
                        </div>

                        {!mergingCluster && selectedItem && (
                          <div className="flex items-center gap-2">
                            {confirmDeleteRepoId === selectedItem.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteRepoItem(selectedItem.id)
                                  }
                                  className="px-3 py-1.5 rounded-control bg-status-manipulated-text text-card font-sans text-xs font-semibold"
                                >
                                  Yakin Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteRepoId(null)}
                                  className="px-3 py-1.5 rounded-control bg-card border border-line font-sans text-xs text-slateink"
                                >
                                  Batal
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteRepoId(selectedItem.id)
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-status-manipulated-bg text-status-manipulated-text border border-status-manipulated-border font-sans text-xs font-medium hover:opacity-90 transition-opacity"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Hapus Spam</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Automated Forensic Callout Box (#F8FAFC surface) */}
                      <div className="p-3.5 rounded-queue bg-forensic border border-line flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-slateink uppercase tracking-wider">
                            SINYAL FORENSIK OTOMATIS
                          </span>
                          <span className="font-mono text-[11px] text-slateink tabular-nums">
                            Skor Risiko: {activeInspectorRecord.risk_score}/100
                          </span>
                        </div>

                        {activeInspectorRecord.detected_triggers.length === 0 ? (
                          <p className="text-xs text-slateink">
                            Tidak ada pemicu otomatis (pola urgensi, shortener,
                            typosquatting, atau akun tiruan) pada laporan ini.
                          </p>
                        ) : (
                          <div className="flex items-center gap-2 flex-wrap">
                            {activeInspectorRecord.detected_triggers.map(
                              (trig, idx) => (
                                <span
                                  key={trig.type + "-" + idx}
                                  className={
                                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-xs " +
                                    triggerPillStyle(trig.type)
                                  }
                                >
                                  {trig.label}
                                </span>
                              )
                            )}
                          </div>
                        )}

                        <div className="pt-2 border-t border-line/80 space-y-1">
                          <p className="text-xs text-obsidian leading-relaxed whitespace-pre-line max-h-28 overflow-y-auto">
                            {activeInspectorRecord.claim_text}
                          </p>
                          {activeInspectorRecord.source_url && (
                            <p className="font-mono text-[11px] text-cobalt break-all">
                              URL Asal: {activeInspectorRecord.source_url}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Curation Form */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (mergingCluster) {
                            handleMergeAndPublish();
                          } else {
                            handleSaveVerification("PUBLISH");
                          }
                        }}
                        className="flex flex-col gap-5"
                      >
                        {/* Judul Klaim Terkurasi */}
                        <label className="flex flex-col gap-1.5">
                          <span className="font-sans text-xs font-semibold text-obsidian">
                            Judul Klaim Terkurasi
                          </span>
                          <input
                            type="text"
                            required
                            minLength={6}
                            maxLength={255}
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="editorial-input bg-card"
                          />
                        </label>

                        {/* 6-Option Visual Status Grid (2x3 clickable cards with colored dots) */}
                        <div className="flex flex-col gap-2">
                          <span className="font-sans text-xs font-semibold text-obsidian">
                            Status Verifikasi Redaksi
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {CATEGORY_STATUSES.map((cat) => {
                              const isPicked = editStatus === cat;
                              return (
                                <button
                                  key={cat}
                                  type="button"
                                  onClick={() => setEditStatus(cat)}
                                  className={
                                    "px-3 py-2.5 rounded-queue flex items-center gap-2 text-left text-xs font-sans transition-all " +
                                    (isPicked
                                      ? STATUS_ACTIVE_CARD_MAP[cat]
                                      : "bg-card border border-line text-obsidian hover:border-line-strong")
                                  }
                                >
                                  <span
                                    className={
                                      "w-2 h-2 rounded-full shrink-0 " +
                                      STATUS_DOT_MAP[cat]
                                    }
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">
                                    {CATEGORY_META[cat].label.replace(
                                      " (Fakta)",
                                      ""
                                    )}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Quick Snippet Pills + Summary Textarea */}
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <label
                              htmlFor="studio-curated-summary"
                              className="font-sans text-xs font-semibold text-obsidian"
                            >
                              Ringkasan Verifikasi Redaksi
                            </label>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {QUICK_REPLY_SNIPPETS.map((snippet) => (
                                <button
                                  key={snippet.id}
                                  type="button"
                                  onClick={() => {
                                    setEditStatus(snippet.category);
                                    setEditSummary(snippet.template);
                                    pushToast(
                                      "Template redaksi disisipkan.",
                                      "info"
                                    );
                                  }}
                                  className="px-2.5 py-1 rounded-full bg-canvas border border-line font-sans text-[11px] font-medium text-slateink hover:text-obsidian hover:border-line-strong transition-colors"
                                >
                                  + {snippet.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <textarea
                            id="studio-curated-summary"
                            rows={3}
                            required
                            minLength={20}
                            value={editSummary}
                            onChange={(e) => setEditSummary(e.target.value)}
                            placeholder="Tuliskan hasil verifikasi berdasarkan bukti primer tanpa memvonis personal..."
                            className="editorial-input bg-card"
                          />
                        </div>

                        {/* Evidence Link Builder (+ Tambah Sumber, min 2) */}
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans text-xs font-semibold text-obsidian">
                              Tautan Bukti Kredibel (Min. 2)
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setEvidenceInputs((prev) =>
                                  prev.length < 10 ? [...prev, ""] : prev
                                )
                              }
                              className="font-sans text-xs font-semibold text-cobalt hover:underline"
                            >
                              + Tambah Sumber
                            </button>
                          </div>

                          <div className="flex flex-col gap-2">
                            {evidenceInputs.map((urlVal, idx) => (
                              <div key={idx} className="flex items-center gap-2">
                                <input
                                  type="url"
                                  value={urlVal}
                                  onChange={(e) => {
                                    const next = [...evidenceInputs];
                                    next[idx] = e.target.value;
                                    setEvidenceInputs(next);
                                  }}
                                  placeholder={
                                    idx === 0
                                      ? "https://instansi.go.id/rilis-resmi"
                                      : idx === 1
                                      ? "https://www.antaranews.com/cek-fakta/..."
                                      : "https://..."
                                  }
                                  className="editorial-input py-2 font-mono text-xs"
                                />
                                {evidenceInputs.length > 2 && (
                                  <button
                                    type="button"
                                    aria-label="Hapus baris sumber"
                                    onClick={() =>
                                      setEvidenceInputs((prev) =>
                                        prev.filter((_, i) => i !== idx)
                                      )
                                    }
                                    className="w-9 h-9 rounded-control border border-line bg-card inline-flex items-center justify-center text-slateink hover:text-status-manipulated-text shrink-0"
                                  >
                                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Bottom Action Bar */}
                        <div className="pt-3 border-t border-line flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                          {!mergingCluster && (
                            <button
                              type="button"
                              disabled={savingVerification}
                              onClick={() =>
                                handleSaveVerification("UPDATE_DRAFT")
                              }
                              className="editorial-btn-secondary py-2.5 px-4 shrink-0"
                            >
                              Simpan Draf
                            </button>
                          )}

                          <button
                            type="submit"
                            disabled={savingVerification}
                            className="editorial-btn-primary flex-1 py-2.5"
                          >
                            {savingVerification ? (
                              <Loader2
                                className="w-4 h-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : mergingCluster ? (
                              <GitMerge className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <Send className="w-4 h-4" aria-hidden="true" />
                            )}
                            <span>
                              {mergingCluster
                                ? "Gabung & Terbitkan Sekaligus"
                                : "Terbitkan ke Repository Publik"}
                            </span>
                          </button>
                        </div>
                      </form>
                    </>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* ================= TAB 2: HEURISTIC PATTERNS & DOMAIN WHITELIST ================= */}
          {activeTab === "patterns" && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slateink">
                  Kelola kata pemicu hoaks, pemendek URL, dan domain resmi
                  rujukan typosquatting beserta bobot skornya.
                </p>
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
                  <label className="block text-xs font-mono uppercase text-slateink">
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
                  <label className="block text-xs font-mono uppercase text-slateink">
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
                  <label className="block text-xs font-mono uppercase text-slateink">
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

              <div className="flex flex-wrap gap-1.5">
                {["ALL", ...PATTERN_TYPES].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPatternTypeFilter(t)}
                    className={
                      "px-3 py-1.5 rounded-full text-xs font-mono transition-colors " +
                      (patternTypeFilter === t
                        ? "bg-obsidian text-card"
                        : "bg-card text-slateink border border-line hover:text-obsidian")
                    }
                  >
                    {t === "ALL" ? "Semua (" + patterns.length + ")" : t}
                  </button>
                ))}
              </div>

              {patternsLoading ? (
                <div className="editorial-card p-8 text-center text-sm text-slateink">
                  Memuat kamus pola...
                </div>
              ) : (
                <div className="editorial-card overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-forensic border-b border-line font-mono text-xs uppercase text-slateink">
                        <th className="p-3.5">Kata / Domain</th>
                        <th className="p-3.5">Tipe</th>
                        <th className="p-3.5">Bobot</th>
                        <th className="p-3.5">Status</th>
                        <th className="p-3.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredPatterns.map((p) => (
                        <tr key={p.id} className="hover:bg-canvas/50">
                          <td className="p-3.5 font-mono font-medium text-obsidian">
                            {p.keyword_or_pattern}
                          </td>
                          <td className="p-3.5 font-mono text-xs text-slateink">
                            {p.category_type}
                          </td>
                          <td className="p-3.5 font-mono text-obsidian tabular-nums">
                            +{p.weight_score}
                          </td>
                          <td className="p-3.5">
                            <button
                              type="button"
                              onClick={() => handleTogglePattern(p)}
                              className={
                                "px-2.5 py-0.5 rounded-full text-xs font-mono border " +
                                (p.is_active
                                  ? "bg-status-verified-bg text-status-verified-text border-status-verified-border"
                                  : "bg-canvas text-slateink border-line")
                              }
                            >
                              {p.is_active ? "AKTIF" : "NONAKTIF"}
                            </button>
                          </td>
                          <td className="p-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeletePattern(p.id)}
                              className="inline-flex items-center gap-1 text-xs font-mono text-status-manipulated-text hover:underline"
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
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slateink">
                  Rujukan publik sekaligus basis pencocokan detektor indikasi
                  akun tiruan.
                </p>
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
                    <label className="block text-xs font-mono uppercase text-slateink">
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
                    <label className="block text-xs font-mono uppercase text-slateink">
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
                    <label className="block text-xs font-mono uppercase text-slateink">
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
                    <label className="block text-xs font-mono uppercase text-slateink">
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
                    <label className="block text-xs font-mono uppercase text-slateink">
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
                    <label className="block text-xs font-mono uppercase text-slateink">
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
                <div className="editorial-card p-8 text-center text-sm text-slateink">
                  Memuat direktori akun resmi...
                </div>
              ) : (
                <div className="editorial-card overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-forensic border-b border-line font-mono text-xs uppercase text-slateink">
                        <th className="p-3.5">Instansi</th>
                        <th className="p-3.5">Kategori</th>
                        <th className="p-3.5">Platform</th>
                        <th className="p-3.5">Handle Resmi</th>
                        <th className="p-3.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {accounts.map((acc) => (
                        <tr key={acc.id} className="hover:bg-canvas/50">
                          <td className="p-3.5 font-medium text-obsidian">
                            <div>{acc.entity_name}</div>
                            <a
                              href={acc.official_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-[11px] text-cobalt hover:underline"
                            >
                              {acc.official_url}
                            </a>
                          </td>
                          <td className="p-3.5 text-xs text-slateink">
                            {acc.entity_category}
                          </td>
                          <td className="p-3.5 font-mono text-xs text-obsidian">
                            {acc.platform}
                          </td>
                          <td className="p-3.5 font-mono text-xs font-semibold text-obsidian">
                            {acc.official_handle}
                          </td>
                          <td className="p-3.5">
                            <button
                              type="button"
                              onClick={() => handleToggleAccount(acc)}
                              className={
                                "px-2.5 py-0.5 rounded-full text-xs font-mono border " +
                                (acc.is_verified
                                  ? "bg-status-verified-bg text-status-verified-text border-status-verified-border"
                                  : "bg-canvas text-slateink border-line")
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
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-slateink">
                  Tindak lanjuti klarifikasi pihak terkait serta perbarui tautan
                  bukti yang kedaluwarsa.
                </p>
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
                <div className="editorial-card p-8 text-center text-sm text-slateink">
                  Memuat data Hak Jawab dan laporan tautan mati...
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                  {/* Sub-panel A: Right of Reply */}
                  <div className="space-y-3">
                    <h2 className="font-sans text-base font-bold text-obsidian flex items-center gap-2">
                      <MessageSquare
                        className="w-4 h-4 text-cobalt"
                        aria-hidden="true"
                      />
                      <span>Pengajuan Hak Jawab ({replies.length})</span>
                    </h2>
                    {replies.length === 0 ? (
                      <div className="editorial-card p-6 text-sm text-slateink">
                        Belum ada pengajuan Hak Jawab.
                      </div>
                    ) : (
                      replies.map((rep) => (
                        <div
                          key={rep.id}
                          className="editorial-card p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                            <span className="font-semibold text-obsidian">
                              {rep.report_code} &middot; {rep.sender_name}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full border border-line bg-canvas text-obsidian">
                              {rep.review_status}
                            </span>
                          </div>
                          <p className="text-xs font-mono text-slateink">
                            Kontak: {rep.sender_contact} &middot;{" "}
                            {formatJakartaDateTime(rep.submitted_at)}
                          </p>
                          <p className="text-sm text-obsidian leading-relaxed bg-forensic p-3 rounded-control border border-line">
                            {rep.clarification_text}
                          </p>
                          <a
                            href={rep.supporting_evidence_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-mono text-cobalt hover:underline break-all"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{rep.supporting_evidence_url}</span>
                          </a>
                          <div className="space-y-2 pt-2 border-t border-line">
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
                                  handleReviewReply(
                                    rep,
                                    "DITERIMA_DAN_DIKOREKSI"
                                  )
                                }
                                className="editorial-btn-primary text-xs py-1.5 px-3"
                              >
                                Diterima &amp; Dikoreksi
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleReviewReply(rep, "DITOLAK")
                                }
                                className="editorial-btn-secondary text-xs py-1.5 px-3 text-status-manipulated-text border-status-manipulated-border"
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
                    <h2 className="font-sans text-base font-bold text-obsidian flex items-center gap-2">
                      <Link2Off
                        className="w-4 h-4 text-status-misleading-text"
                        aria-hidden="true"
                      />
                      <span>Laporan Tautan Mati ({brokenLinks.length})</span>
                    </h2>
                    {brokenLinks.length === 0 ? (
                      <div className="editorial-card p-6 text-sm text-slateink">
                        Tidak ada laporan tautan mati.
                      </div>
                    ) : (
                      brokenLinks.map((brk) => (
                        <div
                          key={brk.id}
                          className="editorial-card p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                            <span className="font-semibold text-obsidian">
                              {brk.report_code}
                            </span>
                            <span
                              className={
                                "px-2.5 py-0.5 rounded-full border " +
                                (brk.status === "SELESAI_DIPERBARUI"
                                  ? "bg-status-verified-bg text-status-verified-text border-status-verified-border"
                                  : "bg-status-misleading-bg text-status-misleading-text border-status-misleading-border")
                              }
                            >
                              {brk.status}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-obsidian">
                            {brk.claim_title}
                          </p>
                          <div className="p-2.5 rounded-control bg-status-manipulated-bg border border-status-manipulated-border text-xs font-mono text-status-manipulated-text break-all">
                            Tautan dilaporkan mati: {brk.broken_url}
                          </div>
                          {brk.visitor_note && (
                            <p className="text-xs text-slateink">
                              Catatan pengunjung: {brk.visitor_note}
                            </p>
                          )}
                          <p className="text-[11px] font-mono text-slateink">
                            Dilaporkan: {formatJakartaDateTime(brk.reported_at)}
                          </p>
                          <div className="space-y-2 pt-2 border-t border-line">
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
              <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-4">
                <p className="text-sm text-slateink">
                  Rekap analitik zona waktu Asia/Jakarta, ekspor CSV aman dari
                  formula injection, dan tampilan cetak resmi.
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={reportMonth}
                    onChange={(e) => {
                      const m = Number(e.target.value);
                      setReportMonth(m);
                      fetchMonthlyReport(m, reportYear);
                    }}
                    aria-label="Pilih bulan laporan"
                    className="editorial-input w-36 text-xs py-2"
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
                    className="editorial-input w-24 text-xs py-2 font-mono"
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
                    <span>Unduh CSV Rekap</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="editorial-btn-secondary text-xs py-2 px-3.5"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Cetak Laporan</span>
                  </button>
                </div>
              </div>

              {reportLoading || !reportData ? (
                <div className="editorial-card p-10 text-center text-sm text-slateink">
                  Menyusun rekap transparansi bulanan...
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="editorial-card p-6 space-y-2 print-break-avoid">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <BrandLogo variant="full" size="sm" />
                      <span className="font-mono text-xs text-slateink tabular-nums">
                        Periode {String(reportData.period.month).padStart(2, "0")}/
                        {reportData.period.year} ({reportData.period.timezone})
                      </span>
                    </div>
                    <h2 className="font-sans text-xl font-bold text-obsidian pt-2">
                      Laporan Transparansi Verifikasi Bulanan TilikFakta
                    </h2>
                    <p className="font-mono text-xs text-slateink">
                      Dihasilkan pada: {reportData.period.generated_at_wib}
                    </p>
                  </div>

                  {/* KPI Grid */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print-break-avoid">
                    <div className="editorial-card p-4">
                      <p className="font-mono text-[11px] uppercase text-slateink">
                        Klaim Tercatat
                      </p>
                      <p className="font-sans text-3xl font-bold text-obsidian mt-1 tabular-nums">
                        {reportData.summary.total_claims_recorded}
                      </p>
                    </div>
                    <div className="editorial-card p-4">
                      <p className="font-mono text-[11px] uppercase text-slateink">
                        Total Pengecekan Publik
                      </p>
                      <p className="font-sans text-3xl font-bold text-obsidian mt-1 tabular-nums">
                        {reportData.summary.total_user_checks}
                      </p>
                    </div>
                    <div className="editorial-card p-4">
                      <p className="font-mono text-[11px] uppercase text-slateink">
                        Dipublikasikan
                      </p>
                      <p className="font-sans text-3xl font-bold text-cobalt mt-1 tabular-nums">
                        {reportData.summary.total_published}
                      </p>
                    </div>
                    <div className="editorial-card p-4">
                      <p className="font-mono text-[11px] uppercase text-slateink">
                        Rata-Rata Waktu Verifikasi
                      </p>
                      <p className="font-sans text-3xl font-bold text-obsidian mt-1 tabular-nums">
                        {reportData.summary.avg_verification_hours} jam
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print-break-avoid">
                    <div className="editorial-card p-5 space-y-3">
                      <h3 className="font-sans text-base font-bold text-obsidian border-b border-line pb-2">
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
                                <span className="text-obsidian">
                                  {CATEGORY_META[cat].label}
                                </span>
                                <span className="font-semibold text-obsidian tabular-nums">
                                  {count}
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-canvas border border-line overflow-hidden">
                                <div
                                  className="h-full bg-cobalt rounded-full"
                                  style={{ width: pct + "%" }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="editorial-card p-5 space-y-3">
                        <h3 className="font-sans text-base font-bold text-obsidian border-b border-line pb-2">
                          Distribusi per Platform
                        </h3>
                        {reportData.platform_distribution.length === 0 ? (
                          <p className="text-xs text-slateink">
                            Belum ada data pada periode ini.
                          </p>
                        ) : (
                          <ul className="space-y-1.5 text-sm">
                            {reportData.platform_distribution.map((row) => (
                              <li
                                key={row.platform}
                                className="flex justify-between font-mono text-xs py-1 border-b border-line/60 last:border-b-0"
                              >
                                <span>{row.platform}</span>
                                <strong className="tabular-nums">
                                  {row.count}
                                </strong>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="editorial-card p-5 space-y-3">
                        <h3 className="font-sans text-base font-bold text-obsidian border-b border-line pb-2">
                          Pola Pemicu Terbanyak
                        </h3>
                        {reportData.top_triggers.length === 0 ? (
                          <p className="text-xs text-slateink">
                            Belum ada pemicu tercatat pada periode ini.
                          </p>
                        ) : (
                          <ul className="space-y-1.5 text-xs">
                            {reportData.top_triggers.map((t) => (
                              <li
                                key={t.label}
                                className="flex items-start justify-between gap-2 py-1 border-b border-line/60 last:border-b-0"
                              >
                                <span className="text-obsidian flex items-center gap-1.5">
                                  <AlertTriangle
                                    className="w-3.5 h-3.5 text-status-misleading-text shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>{t.label}</span>
                                </span>
                                <span className="font-mono font-semibold text-obsidian tabular-nums">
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
                <p className="text-sm text-slateink">
                  Catatan permanen seluruh tindakan verifikasi, penggabungan
                  antrean, pembaruan tautan mati, manajemen direktori, dan
                  ekspor laporan.
                </p>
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
                <div className="editorial-card p-8 text-center text-sm text-slateink">
                  Memuat log audit keamanan...
                </div>
              ) : (
                <div className="editorial-card overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-forensic border-b border-line font-mono uppercase text-slateink">
                        <th className="p-3.5">Waktu (WIB)</th>
                        <th className="p-3.5">Aksi</th>
                        <th className="p-3.5">Entitas &amp; Target</th>
                        <th className="p-3.5">Rincian Aktivitas</th>
                        <th className="p-3.5">Hash IP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-canvas/50">
                          <td className="p-3.5 font-mono whitespace-nowrap text-slateink tabular-nums">
                            {formatJakartaDateTime(log.created_at)}
                          </td>
                          <td className="p-3.5 font-mono font-semibold text-obsidian whitespace-nowrap">
                            {log.action_type}
                          </td>
                          <td className="p-3.5 font-mono text-slateink">
                            {log.target_entity} ({log.target_id})
                          </td>
                          <td className="p-3.5 text-obsidian leading-relaxed">
                            {log.action_detail}
                          </td>
                          <td className="p-3.5 font-mono text-slateink">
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
    </div>
  );
}
