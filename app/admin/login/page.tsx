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
    <div className="min-h-screen bg-newsprint flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-graphite hover:text-editorial"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kembali ke Portal Publik</span>
          </Link>
        </div>

        <div className="editorial-card border-t-4 border-t-editorial p-6 sm:p-8 space-y-6">
          <div className="space-y-3 pb-4 border-b border-rule">
            <BrandLogo variant="full" size="md" />
            <div>
              <h1 className="font-serif text-2xl font-bold text-ink">
                Masuk Meja Verifikator
              </h1>
              <p className="text-xs text-graphite mt-1 leading-relaxed">
                Akses terbatas untuk kurasi antrean moderasi, penerbitan status
                final, pengelolaan direktori resmi, dan tinjauan Hak Jawab.
              </p>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-3 bg-[#FEE2E2] border border-[#991B1B] text-[#991B1B] text-xs font-medium"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-username"
                className="block text-xs font-mono uppercase tracking-wider text-ink font-medium"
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
                placeholder="verifikator"
                className="editorial-input"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-xs font-mono uppercase tracking-wider text-ink font-medium"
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
                  <span>Masuk ke Panel /admin</span>
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-rule flex items-start gap-2 text-[11px] font-mono text-graphite leading-relaxed">
            <ShieldCheck
              className="w-4 h-4 text-editorial shrink-0 mt-0.5"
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

