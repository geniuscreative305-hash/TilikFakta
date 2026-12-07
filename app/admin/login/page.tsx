"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Lock, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useToast } from "@/components/ToastProvider";

export default function AdminLoginPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password
        })
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json.error || "Kredensial tidak sesuai.";
        setErrorMessage(msg);
        pushToast(msg, "error");
        return;
      }

      pushToast("Autentikasi verifikator berhasil.", "success");
      router.push("/admin");
      router.refresh();
    } catch {
      setErrorMessage("Gangguan jaringan saat menghubungi server autentikasi.");
      pushToast("Gagal menghubungi server login.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-slateink hover:text-obsidian transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kembali ke Portal Publik</span>
          </Link>
        </div>

        <div className="bg-card border border-line rounded-[20px] shadow-ambient p-6 sm:p-8 space-y-6">
          <div className="space-y-4 pb-5 border-b border-line">
            <div className="flex items-center justify-between gap-2">
              <BrandLogo variant="compact" size="md" />
              <span className="px-2.5 py-0.5 rounded-md bg-cobalt-tint border border-cobalt-border font-mono text-xs font-medium text-cobalt">
                STUDIO
              </span>
            </div>
            <div>
              <h1 className="font-sans text-2xl font-bold tracking-tight text-obsidian">
                Masuk Verifikator Studio
              </h1>
              <p className="text-xs text-slateink mt-1 leading-relaxed">
                Akses terbatas untuk kurasi antrean moderasi, penerbitan status
                final, pengelolaan direktori resmi, dan tinjauan Hak Jawab.
              </p>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-control bg-status-manipulated-bg border border-status-manipulated-border text-status-manipulated-text text-xs font-medium"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-username"
                className="block text-xs font-mono uppercase tracking-wider text-slateink font-medium"
              >
                Username Verifikator
              </label>
              <input
                id="admin-username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="editorial-input"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-xs font-mono uppercase tracking-wider text-slateink font-medium"
              >
                Kata Sandi
              </label>
              <input
                id="admin-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi verifikator"
                className="editorial-input"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="editorial-btn-primary w-full py-3"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Memverifikasi Sesi...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>Masuk ke Studio Verifikator</span>
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-line flex items-start gap-2 text-[11px] font-mono text-slateink leading-relaxed">
            <ShieldCheck
              className="w-4 h-4 text-cobalt shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              Dilindungi cookie HttpOnly bertanda tangan HMAC-SHA256 (maksimal 8
              jam), pembatasan 5 kali percobaan gagal per 15 menit, dan pencatatan
              log audit.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
