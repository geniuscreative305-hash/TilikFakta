import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Scale,
  SearchCheck,
  ShieldCheck
} from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { StatusStamp } from "@/components/StatusStamp";
import { CATEGORY_META, CATEGORY_STATUSES } from "@/lib/types";

export const metadata: Metadata = {
  title: "Metodologi Forensik & Pedoman Hukum",
  description:
    "Penjelasan transparan mengenai 6 kategori cek fakta TilikFakta, perhitungan bobot forensik digital, alur triangulasi sumber, dan kepatuhan UU ITE serta UU PDP."
};

export default function MethodologyPage() {
  return (
    <PublicShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        <header className="space-y-3 border-b-2 border-ink pb-6">
          <p className="font-mono text-xs uppercase tracking-widest text-editorial font-semibold">
            Transparansi Kerja Redaksi
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink leading-tight">
            Metodologi Cek Fakta, Forensik Digital, dan Pedoman Hukum
          </h1>
          <p className="text-sm sm:text-base text-graphite max-w-3xl leading-relaxed">
            Halaman ini menjelaskan cara kerja TilikFakta saat memproses klaim
            publik, menyusun bobot indikasi risiko awal, memverifikasi sumber
            primer, serta menjaga kepatuhan terhadap peraturan perundang-undangan
            Indonesia.
          </p>
        </header>

        {/* 1. 6 Kategori Cek Fakta */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-editorial" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-bold text-ink">
              1. Definisi 6 Kategori Status Cek Fakta
            </h2>
          </div>
          <p className="text-sm text-graphite leading-relaxed">
            Penetapan status final hanya dilakukan oleh tim verifikator setelah
            penelusuran bukti primer selesai. Setiap laporan arsip terpublikasi
            wajib memuat minimal dua tautan pembanding yang dapat diperiksa ulang
            oleh pembaca.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CATEGORY_STATUSES.map((status) => {
              const meta = CATEGORY_META[status];
              return (
                <div
                  key={status}
                  className={
                    "editorial-card border-l-4 p-5 space-y-2.5 " +
                    meta.borderClass
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <StatusStamp status={status} size="md" />
                    <span className="font-mono text-[11px] text-graphite">
                      {meta.code}
                    </span>
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-ink">
                    {meta.label}
                  </h3>
                  <p className="text-sm text-graphite leading-relaxed">
                    {meta.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Cara Kerja Forensik Digital & Bobot Indikasi */}
        <section className="space-y-4 pt-4 border-t border-rule">
          <div className="flex items-center gap-2">
            <SearchCheck className="w-5 h-5 text-editorial" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-bold text-ink">
              2. Mekanisme Pre-Screening &amp; Perhitungan Bobot Forensik
            </h2>
          </div>
          <p className="text-sm text-graphite leading-relaxed">
            Saat pengunjung mengirim klaim melalui Validator Cek Cepat, mesin
            analisis menjalankan tahapan berikut secara berurutan sebelum
            menampilkan skor indikator risiko (rentang 0 sampai 100):
          </p>

          <div className="editorial-card overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-newsprint border-b border-rule font-mono text-xs uppercase text-graphite">
                  <th className="p-3.5">Tahap Pemeriksaan</th>
                  <th className="p-3.5">Metode Teknis</th>
                  <th className="p-3.5">Rentang Bobot</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule text-ink">
                <tr>
                  <td className="p-3.5 font-semibold">
                    Kanonikalisasi Teks &amp; Pencocokan Repository
                  </td>
                  <td className="p-3.5 text-graphite">
                    Menyamakan singkatan pesan berantai (yg, tdk, sdh, dgn, utk,
                    krn, jgn, blm), menyusun ulang penyamaran huruf angka
                    (leetspeak seperti 0, 1, 3, 4, 5, 7), menghapus simbol
                    dekoratif, lalu mencocokkan sidik jari SHA-256 ke arsip
                    terverifikasi agar klaim fakta tidak pernah dilabeli palsu.
                  </td>
                  <td className="p-3.5 font-mono text-xs">
                    Cocok langsung / Anti-False Positive
                  </td>
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold">
                    Deteksi Pola Teks &amp; Huruf Kapital
                  </td>
                  <td className="p-3.5 text-graphite">
                    Memindai frasa pemicu panik, ajakan sebar berantai, dominasi
                    huruf kapital di atas 45%, dan ketiadaan rujukan primer.
                  </td>
                  <td className="p-3.5 font-mono text-xs">+10 s.d. +28 per pola</td>
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold">
                    Detektor Pemendek URL (Shortener Check)
                  </td>
                  <td className="p-3.5 text-graphite">
                    Mendeteksi domain pemendek tautan (bit.ly, tinyurl.com, s.id,
                    cutt.ly, t.co, rb.gy, is.gd, ow.ly) yang menyembunyikan
                    alamat tujuan asli.
                  </td>
                  <td className="p-3.5 font-mono text-xs">+15 s.d. +20</td>
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold">
                    Detektor Domain Tiruan (Typosquatting)
                  </td>
                  <td className="p-3.5 text-graphite">
                    Menghitung jarak kemiripan string (Levenshtein distance) dan
                    pola spoofing subdomain/ekstensi terhadap daftar domain resmi
                    media kredibel serta situs .go.id instansi Indonesia.
                  </td>
                  <td className="p-3.5 font-mono text-xs">+35 s.d. +40</td>
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold">
                    Pencocokan Direktori Akun Resmi
                  </td>
                  <td className="p-3.5 text-graphite">
                    Membandingkan nama dan handle akun masukan dengan tabel
                    official_accounts. Jika nama instansi mirip namun handle atau
                    platform berbeda, sistem menampilkan rujukan ke kanal resmi.
                  </td>
                  <td className="p-3.5 font-mono text-xs">+28</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Alur Triangulasi Sumber */}
        <section className="space-y-4 pt-4 border-t border-rule">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-editorial" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-bold text-ink">
              3. Alur Verifikasi Triangulasi Sumber Redaksi
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="editorial-card p-5 space-y-2">
              <span className="font-mono text-xs font-bold text-editorial">
                TAHAP 01
              </span>
              <h3 className="font-serif text-lg font-semibold text-ink">
                Pengelompokan &amp; Prioritas Isu
              </h3>
              <p className="text-sm text-graphite leading-relaxed">
                Laporan publik yang masuk ke antrean dipetakan berdasarkan
                lonjakan pengecekan 24 jam (Trending Hoax Alert) dan klaster
                duplikat agar isu yang meluas segera diverifikasi.
              </p>
            </div>

            <div className="editorial-card p-5 space-y-2">
              <span className="font-mono text-xs font-bold text-editorial">
                TAHAP 02
              </span>
              <h3 className="font-serif text-lg font-semibold text-ink">
                Triangulasi Minimal 2 Bukti Primer
              </h3>
              <p className="text-sm text-graphite leading-relaxed">
                Verifikator memeriksa rilis resmi instansi berwenang, arsip
                peraturan, penelusuran gambar terbalik, serta laporan media pers
                terverifikasi Dewan Pers. Sistem menolak penerbitan laporan bila
                tautan bukti kurang dari dua.
              </p>
            </div>

            <div className="editorial-card p-5 space-y-2">
              <span className="font-mono text-xs font-bold text-editorial">
                TAHAP 03
              </span>
              <h3 className="font-serif text-lg font-semibold text-ink">
                Publikasi Terbuka &amp; Koreksi Berkelanjutan
              </h3>
              <p className="text-sm text-graphite leading-relaxed">
                Laporan terbit dengan kode unik harian (VLD-YYYYMMDD-0001),
                tersedia via RSS/JSON Feed, dapat disematkan lewat badge embed,
                dan terbuka atas laporan tautan mati maupun Hak Jawab.
              </p>
            </div>
          </div>
        </section>

        {/* 4. Pedoman Hukum UU ITE & UU PDP */}
        <section className="space-y-4 pt-4 border-t border-rule">
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-editorial" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-bold text-ink">
              4. Pedoman Kepatuhan Hukum (UU ITE Pasal 27A &amp; UU PDP No. 27
              Tahun 2022)
            </h2>
          </div>

          <div className="editorial-card p-6 space-y-4 text-sm text-ink leading-relaxed">
            <div className="space-y-1.5">
              <h3 className="font-semibold text-ink">
                Fokus Penilaian pada Isi Klaim (UU ITE Pasal 27A)
              </h3>
              <p className="text-graphite">
                Seluruh temuan pre-screening dan ringkasan verifikasi TilikFakta
                menilai isi klaim, konteks materi visual, dan keaslian tautan
                berdasarkan bukti pembanding. TilikFakta tidak menuduh niat
                pidana maupun menyerang kehormatan pribadi pemilik akun.
              </p>
            </div>

            <div className="space-y-1.5 pt-3 border-t border-rule">
              <h3 className="font-semibold text-ink">
                Pemrosesan Gambar Ephemeral &amp; Perlindungan Data Pribadi (UU
                PDP No. 27 Tahun 2022)
              </h3>
              <p className="text-graphite">
                Tangkapan layar yang diunggah pada Validator Cek Cepat hanya
                dibaca sementara di memori browser untuk mengekstrak teks klaim,
                lalu langsung dibuang. TilikFakta tidak menyimpan file gambar ke
                penyimpanan awan maupun basis data. Pengunjung diwajibkan
                menyensor nomor telepon, NIK, wajah, dan data pribadi warga
                sipil sebelum mengunggah.
              </p>
            </div>

            <div className="space-y-1.5 pt-3 border-t border-rule">
              <h3 className="font-semibold text-ink">
                Mekanisme Hak Jawab dan Pembaruan Bukti
              </h3>
              <p className="text-graphite">
                Setiap halaman laporan menyediakan Formulir Hak Jawab agar pihak
                terkait dapat mengirim klarifikasi beserta bukti pembanding.
                Seluruh tindak lanjut redaksi tercatat pada log audit dan
                statistik transparansi beranda.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/" className="editorial-btn-primary">
              <span>Coba Validator Cek Cepat</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link href="/simulasi" className="editorial-btn-secondary">
              <span>Ikuti Simulasi Literasi</span>
            </Link>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
