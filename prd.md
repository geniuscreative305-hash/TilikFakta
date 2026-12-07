# PRD: TilikFakta (Portal Validator Konten, Arsip Cek Fakta, Simulasi Literasi, Metodologi, dan Panel Moderasi)

================================================================================
ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)
================================================================================

## 1. Nama Projek dan Masalah Utama
- Nama Aplikasi: TilikFakta
- Masalah yang Diselesaikan: Masyarakat kesulitan memeriksa kebenaran konten media sosial lintas platform (Instagram, TikTok, X, Facebook, YouTube, WhatsApp), membedakan akun resmi dari akun tiruan, serta memeriksa keaslian tautan dan domain berita.
- Pendekatan Inti: Repository pengetahuan bersama yang mencegah false positive. Klaim yang sudah berstatus TERVERIFIKASI di database langsung ditampilkan sebagai fakta terverifikasi beserta bukti resminya saat dicek ulang oleh pengguna lain. Input publik hanya menjalankan pre-screening indikatif dan masuk ke antrean moderasi, sedangkan status final hanya ditetapkan oleh verifikator melalui panel `/admin`.

## 2. Peran Pengguna
- Pengunjung Publik: Memeriksa klaim/URL/akun/screenshot ephemeral, menelusuri arsip cek fakta, membuka laporan mandiri, menyalin kode embed, melaporkan tautan bukti yang mati, mengajukan Hak Jawab, menelusuri direktori akun resmi, mengikuti simulasi literasi digital, dan membaca metodologi.
- Mitra Media dan Komunitas: Menyinkronkan pembaruan verifikasi melalui `/api/feed.json`, `/rss.xml`, dan menyematkan widget `/embed/[code]`.
- Verifikator dan Admin (`/admin`): Masuk melalui `/admin/login`, mengelola antrean moderasi dengan Trending Hoax Alert dan Merge Queue, menerbitkan status final dengan minimal 2 tautan bukti, mengelola kamus pola dan whitelist domain, mengelola direktori akun resmi, meninjau Hak Jawab dan laporan tautan mati, mengekspor rekap bulanan (CSV dan tampilan cetak), serta memantau log audit.

## 3. Arsitektur dan Lingkungan Kerja
- Framework: Next.js App Router (TypeScript, Tailwind CSS).
- Database: PostgreSQL Neon via `@neondatabase/serverless` dengan parameterized queries (`$1, $2, ...`) dan Graceful Fallback Mode in-memory jika `DATABASE_URL` belum dikonfigurasi.
- Penyimpanan Gambar: Ephemeral murni di memori klien (tanpa disk, tanpa Vercel Blob, tanpa kolom binary database).
- Keamanan: Next.js `middleware.ts`, `jose` (HMAC-SHA256 JWT) cookie HttpOnly + Secure + SameSite=Strict (maks 8 jam), `crypto.timingSafeEqual`, rate limiter, validasi `zod`, CSRF & Origin/Referer check pada mutasi admin, XML escaping pada RSS, CSV Formula Injection guard, HTTP Security Headers ketat dengan pengecualian `frame-ancestors *` khusus `/embed/*`.

## 4. Alur Kerja Aplikasi
1. Pengunjung membuka beranda (`/`), melihat pita indikator transparansi redaksi ber-cache, lalu memasukkan klaim/URL/akun/screenshot pada Validator Cek Cepat.
2. Sistem menormalisasi teks (slang dan leetspeak), membentuk `normalized_fingerprint`, lalu mencocokkan terhadap `verified_repository`.
3. Jika cocok dengan klaim terpublikasi, sistem menampilkan status final dan bukti resmi. Jika konteks narasi berbeda pada tautan serupa, sistem memberi indikasi `KONTEKS_KELIRU`. Jika baru, sistem menghitung skor indikasi risiko (0-100) berdasarkan pola teks, shortener, typosquatting domain, dan pencocokan direktori akun resmi, lalu mencatatnya ke antrean moderasi dan `user_checks`.
4. Verifikator login ke `/admin`, meninjau antrean (dengan indikator Trending 24 Jam dan pengelompokan duplikat Merge Queue), menyisipkan template klarifikasi cepat jika perlu, mengisi minimal 2 tautan bukti kredibel, lalu menerbitkan ke repository.
5. Laporan publik tampil di katalog arsip, halaman `/laporan/[code]`, widget `/embed/[code]`, `/api/feed.json`, dan `/rss.xml`.

## 5. Desain Basis Data (7 Tabel PostgreSQL Neon)
1. `verified_repository`: id, report_code, platform, source_account, source_url, claim_title, claim_text, normalized_fingerprint, category_status, risk_score, detected_triggers, verification_summary, evidence_links, check_count, is_published, created_at, updated_at.
2. `user_checks`: id, repository_id, submitted_text, submitted_url, submitted_account, platform, initial_risk_score, checked_at (indeks pada `(repository_id, checked_at)`).
3. `heuristic_patterns`: id, keyword_or_pattern, category_type, weight_score, is_active, created_at.
4. `official_accounts`: id, entity_name, entity_category, platform, official_handle, official_url, description, is_verified, created_at.
5. `right_of_reply`: id, repository_id, sender_name, sender_contact, clarification_text, supporting_evidence_url, review_status, admin_note, submitted_at.
6. `broken_link_reports`: id, repository_id, broken_url, visitor_note, status, reported_at.
7. `admin_audit_logs`: id, action_type, target_entity, target_id, action_detail, ip_hash, created_at.

## 6. Aturan Validasi dan Logika Khusus
- Kode laporan harian sekuensial: `VLD-YYYYMMDD-0001` zona waktu `Asia/Jakarta`, dihitung dari nilai maksimum hari berjalan + 1 dan reset ke `0001` setiap ganti hari.
- 6 kategori status resmi: `TERVERIFIKASI`, `KONTEKS_KELIRU`, `MENYESATKAN`, `MANIPULASI`, `SATIRE`, `BELUM_TERVERIFIKASI`.
- Penerbitan ke repository wajib melampirkan minimal 2 URL bukti kredibel berprotokol `http://` atau `https://`.
- Kepatuhan UU ITE Pasal 27A dan UU PDP No. 27 Tahun 2022: fokus pada isi klaim, tanpa melabeli personal pemilik akun, peringatan sensor data pribadi pada unggah gambar, dan formulir Hak Jawab.

## 7. Rencana Antarmuka
- Estetika Civic Investigative Newsroom: Warm Newsprint (`#F8F7F4`), Pure Paper (`#FFFFFF`), border tegas (`#DCD9D0`), Deep Charcoal (`#161615`), Muted Graphite (`#5C5A54`), Deep Forest Editorial Green (`#1B4332`).
- Tipografi: Newsreader, Plus Jakarta Sans, JetBrains Mono.
- Halaman Publik: `/`, `/laporan/[code]`, `/directory`, `/simulasi`, `/metodologi`, `/embed/[code]`.
- Panel Verifikator: `/admin/login`, `/admin` (6 tab operasional).

## 8. Kriteria Pengujian
- `npx tsc --noEmit` dan `npm run build` selesai tanpa error.
- Semua rute publik dan endpoint API berfungsi baik dengan Neon DB maupun Graceful Fallback Mode.
- Proteksi `/admin` menolak akses tanpa cookie sesi valid dan memblokir brute-force login.
- Header keamanan memblokir framing pada seluruh rute kecuali `/embed/*`.

================================================================================
ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)
================================================================================

- Status Arsitektur: Next.js App Router (TypeScript + Tailwind CSS) + Neon PostgreSQL Serverless + Graceful In-Memory Fallback.
- Skema Database Aktif: 7 tabel non-destruktif di `db/schema.sql` dan seed idempoten di `db/seed.ts`.
- Logika Bisnis Aktif: Text Canonicalizer (slang + leetspeak), SHA-256 fingerprint, Repository Anti-False-Positive matcher, Shortener/Typosquatting/Impostor Account analyzer, Trending 24 Jam, Merge Queue, Quick Reply Snippets, Daily Sequential `VLD-YYYYMMDD-0001` (`Asia/Jakarta`), Server-Side Pagination + Lazy Loading, Optimistic UI, dan CSV Formula Injection Guard.
- Log Pembaruan Resmi:
  - Inisialisasi penuh TilikFakta v1.0 sesuai spesifikasi arsitektur, keamanan, dan desain editorial.
  - Hardening konfigurasi lokal: `.env.local` dikonfigurasi dengan kredensial `ADMIN_USERNAME=verifikator` + hash SHA-256 terbaru, `lib/db.ts` otomatis mendeteksi dan menolak placeholder `DATABASE_URL` agar Graceful Fallback Mode tetap aman, dan `db/seed.ts` otomatis membaca `.env.local` / `.env` saat dijalankan.
  - Hardening UI publik & login admin: tombol/tautan `/admin` dihapus dari header desktop, drawer mobile, dan footer publik (`components/PublicShell.tsx`), serta placeholder username default dihapus dari `app/admin/login/page.tsx`.
  - Perbaikan OCR & Katalog Arsip: CSP `next.config.mjs` kini mengizinkan `blob:`/`data:` pada `connect-src`, `script-src`, dan `child-src` untuk worker OCR ephemeral berbasis `<canvas>` in-memory (`createWorker` + `worker.terminate()` + fallback bahasa), serta urutan arsip dikunci deterministik `ORDER BY updated_at DESC, created_at DESC, id DESC` dengan `Cache-Control: no-store` dan kartu utama `Terbaru` di posisi puncak pada filter `Semua Kategori`.
  - Hybrid Ephemeral OCR (`app/api/ocr/route.ts` + `components/HomePortalClient.tsx`): pembacaan gambar kini mencoba Gemini Vision API secara RAM-only (`GEMINI_API_KEY`, nol disk/Blob/DB) untuk akurasi tinggi pada poster berwarna, dengan fallback otomatis ke Tesseract.js browser yang ditingkatkan (grayscale, kontras adaptif, auto-invert latar gelap, PSM 11, dan filter confidence >= 52).
  - Modernisasi UI/UX Modern Civic Tech & Verifikator Studio: palet Cool Alabaster (`#F6F7F9`), Pure White (`#FFFFFF`), Carbon Obsidian (`#0F172A`), Royal Cobalt (`#1D4ED8`), tipografi `Plus Jakarta Sans` + `JetBrains Mono`, logo geometris Obsidian-Cobalt, Top Navbar mengambang (tanpa tombol `/admin`), Centered Hero + Unified Omnibox Validator (4 tab mode), Bento Grid 4 kartu transparansi, Grid 3 kolom Arsip Cek Fakta Terbaru, serta Panel `/admin` bergaya Verifikator Studio dengan Fixed Left Sidebar (`240px`) dan Split-Pane Triage Studio (5 col daftar + 7 col inspektor sticky).

