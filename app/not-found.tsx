import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-newsprint flex items-center justify-center px-4">
      <div className="editorial-card border-t-4 border-t-editorial max-w-md w-full p-8 space-y-5 text-center">
        <div className="flex justify-center">
          <BrandLogo variant="compact" size="md" />
        </div>
        <p className="font-mono text-xs uppercase tracking-widest text-graphite">
          404 / Arsip Tidak Ditemukan
        </p>
        <h1 className="font-serif text-2xl font-bold text-ink">
          Laporan atau halaman yang Anda cari belum tersedia.
        </h1>
        <p className="text-sm text-graphite leading-relaxed">
          Periksa kembali kode laporan (format VLD-YYYYMMDD-0001) atau kembali
          ke katalog arsip cek fakta publik.
        </p>
        <div className="pt-2">
          <Link href="/" className="editorial-btn-primary">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Beranda TilikFakta</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

