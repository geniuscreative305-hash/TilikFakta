"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, FileJson, Menu, Rss, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

const NAV_ITEMS = [
  { href: "/#validator", matchPath: "/", label: "Validator" },
  { href: "/#arsip", matchPath: "/#arsip", label: "Arsip Fakta" },
  { href: "/directory", matchPath: "/directory", label: "Direktori Resmi" },
  { href: "/simulasi", matchPath: "/simulasi", label: "Simulasi Literasi" },
  { href: "/metodologi", matchPath: "/metodologi", label: "Metodologi" }
];

interface PublicShellProps {
  children: React.ReactNode;
  verifiedCount?: number;
}

export function PublicShell({ children, verifiedCount }: PublicShellProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [feedOpen, setFeedOpen] = useState(false);
  const [liveCount, setLiveCount] = useState<number | null>(
    typeof verifiedCount === "number" ? verifiedCount : null
  );
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof verifiedCount === "number") {
      setLiveCount(verifiedCount);
      return;
    }
    let cancelled = false;
    fetch("/api/stats")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.total_verified_claims === "number") {
          setLiveCount(data.total_verified_claims);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [verifiedCount]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (feedRef.current && !feedRef.current.contains(e.target as Node)) {
        setFeedOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-obsidian">
      {/* Minimal Floating Top Navbar */}
      <header className="no-print sticky top-0 z-30 bg-card/95 backdrop-blur-sm border-b border-line">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Left: Brand */}
          <Link
            href="/"
            className="flex items-center shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
            aria-label="Beranda TilikFakta"
          >
            <BrandLogo variant="compact" size="md" />
          </Link>

          {/* Center: Horizontal Pill Links */}
          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.matchPath === "/"
                  ? pathname === "/"
                  : item.matchPath.startsWith("/#")
                  ? false
                  : pathname.startsWith(item.matchPath);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={
                    "px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors " +
                    (isActive
                      ? "bg-canvas border border-line font-semibold text-obsidian"
                      : "text-slateink hover:text-obsidian hover:bg-canvas")
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Live Status Chip + Feed RSS/JSON Popover */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <Link
              href="/#arsip"
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-status-verified-bg text-status-verified-text font-mono text-xs tabular-nums border border-status-verified-border/60 hover:opacity-90 transition-opacity"
            >
              <span
                className="w-1.5 h-1.5 rounded-full bg-status-verified-text"
                aria-hidden="true"
              />
              <span>
                {liveCount !== null
                  ? "Live Repository · " + liveCount + " Terverifikasi"
                  : "Live Repository"}
              </span>
            </Link>

            <div ref={feedRef} className="relative">
              <button
                type="button"
                onClick={() => setFeedOpen((prev) => !prev)}
                aria-expanded={feedOpen}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-card border border-line font-mono text-xs text-obsidian hover:border-line-strong hover:bg-canvas transition-colors"
              >
                <span>Feed RSS/JSON</span>
                <ChevronDown className="w-3.5 h-3.5 text-slateink" aria-hidden="true" />
              </button>

              {feedOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-card border border-line rounded-queue shadow-card p-1.5 z-40">
                  <a
                    href="/rss.xml"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setFeedOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-mono text-obsidian hover:bg-canvas"
                  >
                    <Rss className="w-3.5 h-3.5 text-cobalt" aria-hidden="true" />
                    <span>RSS 2.0 XML (/rss.xml)</span>
                  </a>
                  <a
                    href="/api/feed.json"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setFeedOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-mono text-obsidian hover:bg-canvas"
                  >
                    <FileJson className="w-3.5 h-3.5 text-cobalt" aria-hidden="true" />
                    <span>JSON Feed (/api/feed.json)</span>
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-expanded={drawerOpen}
            aria-label={drawerOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-control border border-line bg-card text-obsidian hover:border-line-strong"
          >
            {drawerOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Responsive Mobile Drawer */}
        {drawerOpen && (
          <div className="lg:hidden border-t border-line bg-card px-4 py-3 space-y-1.5 shadow-card">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.matchPath === "/"
                  ? pathname === "/"
                  : item.matchPath.startsWith("/#")
                  ? false
                  : pathname.startsWith(item.matchPath);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                  className={
                    "block px-3.5 py-2.5 rounded-control text-sm font-medium transition-colors " +
                    (isActive
                      ? "bg-cobalt-tint text-cobalt font-semibold"
                      : "text-obsidian hover:bg-canvas")
                  }
                >
                  {item.label}
                </Link>
              );
            })}

            <div className="pt-2.5 mt-2 border-t border-line flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-status-verified-bg text-status-verified-text font-mono text-xs tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-status-verified-text" aria-hidden="true" />
                <span>
                  {liveCount !== null
                    ? liveCount + " Terverifikasi"
                    : "Live Repository"}
                </span>
              </span>

              <div className="flex items-center gap-2">
                <a
                  href="/rss.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line text-xs font-mono text-slateink"
                >
                  <Rss className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>RSS</span>
                </a>
                <a
                  href="/api/feed.json"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line text-xs font-mono text-slateink"
                >
                  <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>JSON</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Clean Modern Footer */}
      <footer className="no-print border-t border-line bg-card mt-14">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-xs font-medium text-obsidian tracking-wide">
              TILIKFAKTA &middot; PLATFORM VERIFIKASI KLAIM PUBLIK
            </p>
            <p className="text-xs text-slateink">
              Penilaian berfokus pada isi klaim &amp; bukti pembanding (WIB).
              Hasil pre-screening bersifat indikatif.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slateink">
            <Link href="/directory" className="hover:text-obsidian">
              Direktori Resmi
            </Link>
            <Link href="/simulasi" className="hover:text-obsidian">
              Simulasi
            </Link>
            <Link href="/metodologi" className="hover:text-obsidian">
              Metodologi &amp; UU PDP
            </Link>
            <a
              href="/rss.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono hover:text-cobalt"
            >
              RSS
            </a>
            <a
              href="/api/feed.json"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono hover:text-cobalt"
            >
              JSON Feed
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
