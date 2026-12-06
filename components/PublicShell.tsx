"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CheckSquare,
  FileJson,
  Lock,
  Menu,
  Rss,
  SearchCheck,
  ShieldCheck,
  X
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";

const NAV_ITEMS = [
  { href: "/", label: "Validator & Arsip", icon: SearchCheck },
  { href: "/directory", label: "Direktori Resmi", icon: ShieldCheck },
  { href: "/simulasi", label: "Simulasi Literasi", icon: CheckSquare },
  { href: "/metodologi", label: "Metodologi", icon: BookOpen }
];

export function PublicShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-newsprint text-ink">
      <header className="no-print sticky top-0 z-40 bg-paper/95 backdrop-blur-sm border-b border-rule">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-16 flex items-center justify-between gap-4">
            <Link
              href="/"
              className="flex items-center focus-visible:outline-editorial"
              aria-label="Beranda TilikFakta"
            >
              <BrandLogo variant="full" size="md" />
            </Link>

            <nav
              aria-label="Navigasi utama"
              className="hidden md:flex items-center gap-1"
            >
              {NAV_ITEMS.map((item) => {
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={
                      "inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 transition-colors " +
                      (isActive
                        ? "border-editorial text-editorial bg-newsprint/60"
                        : "border-transparent text-graphite hover:text-ink hover:border-rule")
                    }
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="hidden md:flex items-center gap-2">
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono uppercase tracking-wider border border-rule text-graphite hover:border-ink hover:text-ink transition-colors"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Panel Verifikator</span>
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-expanded={drawerOpen}
              aria-label={drawerOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 border border-rule bg-paper text-ink hover:border-ink"
            >
              {drawerOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {drawerOpen && (
          <div className="md:hidden border-t border-rule bg-paper px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                  className={
                    "flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium border-l-2 " +
                    (isActive
                      ? "border-editorial bg-newsprint text-editorial"
                      : "border-transparent text-ink hover:bg-newsprint/60")
                  }
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <div className="pt-2 mt-2 border-t border-rule flex flex-wrap gap-2">
              <Link
                href="/admin"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono uppercase tracking-wider border border-rule text-graphite"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Panel Verifikator</span>
              </Link>
              <a
                href="/rss.xml"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono border border-rule text-graphite"
              >
                <Rss className="w-3.5 h-3.5" aria-hidden="true" />
                <span>RSS</span>
              </a>
              <a
                href="/api/feed.json"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono border border-rule text-graphite"
              >
                <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
                <span>JSON Feed</span>
              </a>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="no-print border-t border-rule bg-paper mt-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-rule">
            <div className="md:col-span-5 space-y-3">
              <BrandLogo variant="full" size="sm" />
              <p className="text-sm text-graphite leading-relaxed max-w-md">
                Meja verifikasi publik untuk memeriksa klaim media sosial,
                membandingkan tautan dan domain, serta menyimpan rujukan fakta
                terbuka. Penilaian redaksi berfokus pada isi klaim dan bukti
                pembanding sesuai UU ITE Pasal 27A serta UU PDP No. 27 Tahun
                2022.
              </p>
            </div>

            <div className="md:col-span-4 space-y-2.5">
              <h2 className="font-mono text-xs uppercase tracking-wider text-ink font-semibold">
                Kanal Publik
              </h2>
              <ul className="space-y-1.5 text-sm text-graphite">
                <li>
                  <Link href="/" className="hover:text-editorial">
                    Validator Cek Cepat &amp; Arsip Fakta
                  </Link>
                </li>
                <li>
                  <Link href="/directory" className="hover:text-editorial">
                    Direktori Akun &amp; Kanal Resmi
                  </Link>
                </li>
                <li>
                  <Link href="/simulasi" className="hover:text-editorial">
                    Simulasi Tebak Fakta vs Manipulasi
                  </Link>
                </li>
                <li>
                  <Link href="/metodologi" className="hover:text-editorial">
                    Metodologi Forensik &amp; Pedoman Hukum
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-2.5">
              <h2 className="font-mono text-xs uppercase tracking-wider text-ink font-semibold">
                Sinkronisasi Mitra
              </h2>
              <div className="flex flex-col gap-2 text-sm">
                <a
                  href="/rss.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-graphite hover:text-editorial"
                >
                  <Rss className="w-4 h-4" aria-hidden="true" />
                  <span>RSS 2.0 XML (/rss.xml)</span>
                </a>
                <a
                  href="/api/feed.json"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-graphite hover:text-editorial"
                >
                  <FileJson className="w-4 h-4" aria-hidden="true" />
                  <span>JSON Feed (/api/feed.json)</span>
                </a>
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-2 text-graphite hover:text-editorial pt-1"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>Akses Meja Verifikator (/admin)</span>
                </Link>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-graphite font-mono">
            <span>
              &copy; {new Date().getFullYear()} TilikFakta. Seluruh tanggal
              menggunakan zona waktu Asia/Jakarta (WIB).
            </span>
            <span>
              Hasil pre-screening otomatis bersifat indikatif dan tidak
              memvonis personal.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

