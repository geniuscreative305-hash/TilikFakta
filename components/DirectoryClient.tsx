"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Search,
  ShieldCheck
} from "lucide-react";
import {
  ENTITY_CATEGORIES,
  OfficialAccountRecord,
  PLATFORMS
} from "@/lib/types";
import { useToast } from "./ToastProvider";

interface DirectoryClientProps {
  initialItems: OfficialAccountRecord[];
  initialTotal: number;
}

export function DirectoryClient({
  initialItems,
  initialTotal
}: DirectoryClientProps) {
  const { pushToast } = useToast();
  const [items, setItems] = useState<OfficialAccountRecord[]>(initialItems);
  const [total, setTotal] = useState<number>(initialTotal);
  const [offset, setOffset] = useState<number>(initialItems.length);
  const [hasMore, setHasMore] = useState<boolean>(
    initialItems.length < initialTotal
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  const [platform, setPlatform] = useState("ALL");

  const fetchDirectory = useCallback(
    async (opts: {
      q: string;
      category: string;
      platform: string;
      offset: number;
      append: boolean;
    }) => {
      if (opts.append) setLoadingMore(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams({
          limit: "12",
          offset: String(opts.offset),
          q: opts.q,
          category: opts.category,
          platform: opts.platform
        });
        const res = await fetch("/api/directory?" + params.toString());
        const json = await res.json();
        if (!res.ok) {
          pushToast(json.error || "Gagal memuat direktori akun resmi.", "error");
          return;
        }
        const incoming = (json.items || []) as OfficialAccountRecord[];
        setItems((prev) => (opts.append ? [...prev, ...incoming] : incoming));
        setTotal(Number(json.total ?? incoming.length));
        setOffset(opts.offset + incoming.length);
        setHasMore(Boolean(json.has_more));
      } catch {
        pushToast("Koneksi terputus saat memuat direktori.", "error");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [pushToast]
  );

  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      fetchDirectory({
        q: query.trim(),
        category,
        platform,
        offset: 0,
        append: false
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [query, category, platform, fetchDirectory]);

  const copyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      pushToast(label + " berhasil disalin.", "success");
    } catch {
      pushToast("Gagal menyalin ke papan klip.", "error");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <header className="space-y-2 border-b-2 border-ink pb-6">
        <p className="font-mono text-xs uppercase tracking-widest text-editorial font-semibold">
          Rujukan Keaslian Akun &amp; Kanal Publik
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
          Direktori Akun dan Kanal Resmi Terverifikasi ({total})
        </h1>
        <p className="text-sm sm:text-base text-graphite max-w-3xl leading-relaxed">
          Cocokkan nama akun media sosial atau situs web instansi pemerintah,
          lembaga kesehatan, otoritas keuangan, layanan publik, dan media pers
          terverifikasi Dewan Pers sebelum mempercayai unggahan atau tautan
          pendaftaran.
        </p>
      </header>

      {/* Search & Filter Controls */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-graphite absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama instansi, handle (@kemenkes_ri), atau domain..."
              aria-label="Cari direktori akun resmi"
              className="editorial-input pl-9"
            />
          </div>

          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            aria-label="Filter platform"
            className="editorial-input sm:w-44"
          >
            <option value="ALL">Semua Platform</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter kategori instansi">
          <button
            type="button"
            onClick={() => setCategory("ALL")}
            className={
              "px-3 py-1.5 text-xs font-mono uppercase tracking-wider border transition-colors " +
              (category === "ALL"
                ? "bg-editorial text-newsprint border-editorial"
                : "bg-paper text-graphite border-rule hover:border-ink hover:text-ink")
            }
          >
            Semua Kategori
          </button>
          {ENTITY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={
                "px-3 py-1.5 text-xs font-mono uppercase tracking-wider border transition-colors " +
                (category === cat
                  ? "bg-editorial text-newsprint border-editorial"
                  : "bg-paper text-graphite border-rule hover:border-ink hover:text-ink")
              }
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Directory Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="editorial-card p-5 space-y-3">
              <div className="h-4 w-28 editorial-skeleton" />
              <div className="h-6 w-3/4 editorial-skeleton" />
              <div className="h-4 w-full editorial-skeleton" />
              <div className="h-8 w-full editorial-skeleton" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="editorial-card p-10 text-center space-y-2">
          <p className="font-serif text-lg font-semibold text-ink">
            Tidak ditemukan akun resmi yang cocok dengan pencarian Anda.
          </p>
          <p className="text-sm text-graphite">
            Periksa ejaan nama instansi atau ubah filter kategori.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((acc) => (
              <article
                key={acc.id}
                className="editorial-card-interactive p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-wider px-2 py-0.5 bg-newsprint border border-rule text-graphite">
                      {acc.entity_category}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#0F5132] bg-[#E8F5EE] border border-[#0F5132]/40 px-2 py-0.5">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      <span>{acc.platform}</span>
                    </span>
                  </div>

                  <h2 className="font-serif text-xl font-semibold text-ink leading-snug">
                    {acc.entity_name}
                  </h2>

                  <div className="p-2.5 bg-newsprint border border-rule font-mono text-xs text-ink flex items-center justify-between gap-2">
                    <span className="truncate font-semibold">
                      {acc.official_handle}
                    </span>
                    <ShieldCheck
                      className="w-4 h-4 text-editorial shrink-0"
                      aria-hidden="true"
                    />
                  </div>

                  {acc.description && (
                    <p className="text-xs text-graphite leading-relaxed">
                      {acc.description}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-rule flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      copyValue(acc.official_handle, "Handle " + acc.official_handle)
                    }
                    className="editorial-btn-secondary text-xs py-1.5 px-2.5 flex-1"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin Handle</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyValue(acc.official_url, "Tautan resmi")}
                    className="editorial-btn-secondary text-xs py-1.5 px-2.5"
                    aria-label={"Salin tautan resmi " + acc.entity_name}
                  >
                    <span>Salin URL</span>
                  </button>
                  <a
                    href={acc.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="editorial-btn-primary text-xs py-1.5 px-2.5"
                    aria-label={"Buka kanal resmi " + acc.entity_name}
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() =>
                  fetchDirectory({
                    q: query.trim(),
                    category,
                    platform,
                    offset,
                    append: true
                  })
                }
                disabled={loadingMore}
                className="editorial-btn-secondary px-6"
              >
                {loadingMore ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Memuat...</span>
                  </>
                ) : (
                  <span>
                    Muat Lebih Banyak ({items.length} dari {total})
                  </span>
                )}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

