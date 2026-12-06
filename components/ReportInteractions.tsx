"use client";

import React, { useState } from "react";
import {
  Code2,
  Copy,
  Flag,
  MessageSquarePlus,
  Send,
  Share2
} from "lucide-react";
import { RepositoryRecord } from "@/lib/types";
import { useToast } from "./ToastProvider";

interface ReportInteractionsProps {
  report: RepositoryRecord;
  siteUrl?: string;
}

export function ReportInteractions({
  report,
  siteUrl
}: ReportInteractionsProps) {
  const { pushToast } = useToast();
  const [activePanel, setActivePanel] = useState<
    "none" | "embed" | "broken" | "reply"
  >("none");

  // Broken link state
  const [brokenUrl, setBrokenUrl] = useState<string>(
    report.evidence_links[0] || ""
  );
  const [brokenNote, setBrokenNote] = useState("");
  const [submittingBroken, setSubmittingBroken] = useState(false);
  const [brokenSubmitted, setBrokenSubmitted] = useState(false);

  // Right of reply state
  const [senderName, setSenderName] = useState("");
  const [senderContact, setSenderContact] = useState("");
  const [clarificationText, setClarificationText] = useState("");
  const [supportingUrl, setSupportingUrl] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);
  const [replySubmitted, setReplySubmitted] = useState(false);

  const resolvedOrigin =
    typeof window !== "undefined"
      ? window.location.origin
      : siteUrl || "https://tilikfakta.id";

  const reportShareUrl = resolvedOrigin + "/laporan/" + report.report_code;
  const embedSrcUrl = resolvedOrigin + "/embed/" + report.report_code;
  const iframeSnippet =
    '<iframe src="' +
    embedSrcUrl +
    '" title="Badge Cek Fakta TilikFakta ' +
    report.report_code +
    '" width="100%" height="230" style="border:1px solid #DCD9D0;max-width:560px;" loading="lazy"></iframe>';

  const copyText = async (text: string, successLabel: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushToast(successLabel, "success");
    } catch {
      pushToast("Gagal menyalin ke papan klip browser.", "error");
    }
  };

  const handleSubmitBrokenLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brokenUrl) {
      pushToast("Pilih tautan bukti yang bermasalah terlebih dahulu.", "error");
      return;
    }
    setSubmittingBroken(true);
    try {
      const res = await fetch("/api/broken-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repository_id: report.id,
          broken_url: brokenUrl,
          visitor_note: brokenNote.trim()
        })
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Gagal mengirim laporan tautan mati.", "error");
        return;
      }
      setBrokenSubmitted(true);
      setBrokenNote("");
      pushToast(
        json.message || "Laporan tautan mati dikirim ke verifikator.",
        "success"
      );
    } catch {
      pushToast("Koneksi gagal saat mengirim laporan tautan mati.", "error");
    } finally {
      setSubmittingBroken(false);
    }
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReply(true);
    try {
      const res = await fetch("/api/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repository_id: report.id,
          sender_name: senderName.trim(),
          sender_contact: senderContact.trim(),
          clarification_text: clarificationText.trim(),
          supporting_evidence_url: supportingUrl.trim()
        })
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast(json.error || "Gagal mengirim Hak Jawab.", "error");
        return;
      }
      setReplySubmitted(true);
      setSenderName("");
      setSenderContact("");
      setClarificationText("");
      setSupportingUrl("");
      pushToast(
        json.message || "Pengajuan Hak Jawab diterima redaksi.",
        "success"
      );
    } catch {
      pushToast("Koneksi gagal saat mengirim pengajuan Hak Jawab.", "error");
    } finally {
      setSubmittingReply(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() =>
            copyText(reportShareUrl, "Tautan laporan mandiri berhasil disalin.")
          }
          className="editorial-btn-secondary text-xs py-2 px-3"
        >
          <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Salin Tautan Laporan</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setActivePanel((p) => (p === "embed" ? "none" : "embed"))
          }
          className="editorial-btn-secondary text-xs py-2 px-3"
        >
          <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Salin Kode Embed</span>
        </button>

        {report.evidence_links.length > 0 && (
          <button
            type="button"
            onClick={() =>
              setActivePanel((p) => (p === "broken" ? "none" : "broken"))
            }
            className="editorial-btn-secondary text-xs py-2 px-3"
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lapor Tautan Mati</span>
          </button>
        )}

        <button
          type="button"
          onClick={() =>
            setActivePanel((p) => (p === "reply" ? "none" : "reply"))
          }
          className="editorial-btn-secondary text-xs py-2 px-3"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ajukan Hak Jawab</span>
        </button>
      </div>

      {activePanel === "embed" && (
        <div className="editorial-card p-4 space-y-3 bg-newsprint/60">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-ink">
              Kode Embed Badge Cek Fakta (iframe)
            </h4>
            <button
              type="button"
              onClick={() =>
                copyText(iframeSnippet, "Snippet iframe berhasil disalin.")
              }
              className="editorial-btn-primary text-xs py-1.5 px-3"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Salin Snippet</span>
            </button>
          </div>
          <pre className="p-3 bg-paper border border-rule text-xs font-mono text-ink overflow-x-auto whitespace-pre-wrap break-all">
            {iframeSnippet}
          </pre>
          <p className="text-xs text-graphite">
            Widget berjalan pada rute terisolasi{" "}
            <code className="font-mono text-ink">
              /embed/{report.report_code}
            </code>{" "}
            dan bersifat read-only.
          </p>
        </div>
      )}

      {activePanel === "broken" && (
        <form
          onSubmit={handleSubmitBrokenLink}
          className="editorial-card p-4 space-y-3 bg-newsprint/60"
        >
          <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-ink">
            Lapor Tautan Bukti Mati / Kedaluwarsa
          </h4>
          {brokenSubmitted && (
            <p className="text-xs bg-[#E8F5EE] text-[#0F5132] border border-[#0F5132]/30 px-3 py-2">
              Terima kasih. Laporan tautan mati telah dicatat untuk diperbarui
              oleh verifikator redaksi.
            </p>
          )}
          <div className="space-y-1.5">
            <label
              htmlFor={"broken-url-" + report.id}
              className="block text-xs font-medium text-ink"
            >
              Pilih URL bukti yang bermasalah
            </label>
            <select
              id={"broken-url-" + report.id}
              value={brokenUrl}
              onChange={(e) => setBrokenUrl(e.target.value)}
              className="editorial-input text-xs font-mono"
              required
            >
              {report.evidence_links.map((link) => (
                <option key={link} value={link}>
                  {link}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor={"broken-note-" + report.id}
              className="block text-xs font-medium text-ink"
            >
              Catatan singkat (opsional)
            </label>
            <input
              id={"broken-note-" + report.id}
              type="text"
              maxLength={255}
              value={brokenNote}
              onChange={(e) => setBrokenNote(e.target.value)}
              placeholder="Contoh: Halaman 404 atau dialihkan ke beranda"
              className="editorial-input text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={submittingBroken}
            className="editorial-btn-primary text-xs py-2 px-3.5"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {submittingBroken ? "Mengirim..." : "Kirim Laporan Tautan Mati"}
            </span>
          </button>
        </form>
      )}

      {activePanel === "reply" && (
        <form
          onSubmit={handleSubmitReply}
          className="editorial-card p-4 space-y-3 bg-newsprint/60"
        >
          <div>
            <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-ink">
              Formulir Hak Jawab &amp; Klarifikasi Resmi
            </h4>
            <p className="text-xs text-graphite mt-1">
              Sesuai prinsip verifikasi berimbang dan kepatuhan UU ITE Pasal
              27A, pihak terkait dapat mengajukan klarifikasi beserta tautan
              dokumen pembanding untuk ditinjau redaksi.
            </p>
          </div>

          {replySubmitted && (
            <p className="text-xs bg-[#E8F5EE] text-[#0F5132] border border-[#0F5132]/30 px-3 py-2">
              Pengajuan Hak Jawab telah masuk ke antrean tinjauan redaksi
              TilikFakta.
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor={"reply-name-" + report.id}
                className="block text-xs font-medium text-ink"
              >
                Nama Pengaju / Instansi
              </label>
              <input
                id={"reply-name-" + report.id}
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Nama lengkap atau perwakilan resmi"
                className="editorial-input text-xs"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor={"reply-contact-" + report.id}
                className="block text-xs font-medium text-ink"
              >
                Kontak Konfirmasi (Email / Kanal Resmi)
              </label>
              <input
                id={"reply-contact-" + report.id}
                type="text"
                required
                minLength={4}
                maxLength={120}
                value={senderContact}
                onChange={(e) => setSenderContact(e.target.value)}
                placeholder="humas@instansi.go.id"
                className="editorial-input text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor={"reply-url-" + report.id}
              className="block text-xs font-medium text-ink"
            >
              Tautan Bukti Pembanding (http:// atau https://)
            </label>
            <input
              id={"reply-url-" + report.id}
              type="url"
              required
              value={supportingUrl}
              onChange={(e) => setSupportingUrl(e.target.value)}
              placeholder="https://instansi.go.id/klarifikasi-resmi"
              className="editorial-input text-xs font-mono"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor={"reply-text-" + report.id}
              className="block text-xs font-medium text-ink"
            >
              Uraian Klarifikasi (minimal 20 karakter)
            </label>
            <textarea
              id={"reply-text-" + report.id}
              rows={3}
              required
              minLength={20}
              maxLength={3000}
              value={clarificationText}
              onChange={(e) => setClarificationText(e.target.value)}
              placeholder="Jelaskan bagian klaim yang perlu diluruskan beserta rujukan datanya."
              className="editorial-input text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={submittingReply}
            className="editorial-btn-primary text-xs py-2 px-3.5"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {submittingReply ? "Mengirim..." : "Kirim Pengajuan Hak Jawab"}
            </span>
          </button>
        </form>
      )}
    </div>
  );
}

