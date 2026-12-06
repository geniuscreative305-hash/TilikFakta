import { buildNormalizedFingerprint } from "./analyzer";
import {
  AdminAuditLogRecord,
  BrokenLinkReportRecord,
  HeuristicPatternRecord,
  OfficialAccountRecord,
  RepositoryRecord,
  RightOfReplyRecord,
  UserCheckRecord
} from "./types";

export interface SeedRepositoryInput {
  report_code: string;
  platform: string;
  source_account: string;
  source_url: string;
  claim_title: string;
  claim_text: string;
  category_status: RepositoryRecord["category_status"];
  risk_score: number;
  detected_triggers: RepositoryRecord["detected_triggers"];
  verification_summary: string;
  evidence_links: string[];
  check_count: number;
  is_published: boolean;
  hoursAgo?: number;
}

export const SEED_HEURISTIC_PATTERNS: Array<{
  keyword_or_pattern: string;
  category_type: HeuristicPatternRecord["category_type"];
  weight_score: number;
}> = [
  // 12 pola kata pemicu hoaks bahasa Indonesia
  { keyword_or_pattern: "sebarkan sebelum dihapus", category_type: "KATA_PEMICU", weight_score: 24 },
  { keyword_or_pattern: "info a1", category_type: "KATA_PEMICU", weight_score: 20 },
  { keyword_or_pattern: "bantuan dana gratis", category_type: "KATA_PEMICU", weight_score: 22 },
  { keyword_or_pattern: "klik tautan sekarang", category_type: "KATA_PEMICU", weight_score: 18 },
  { keyword_or_pattern: "batas waktu hari ini", category_type: "KATA_PEMICU", weight_score: 18 },
  { keyword_or_pattern: "rekening anda akan diblokir", category_type: "KATA_PEMICU", weight_score: 28 },
  { keyword_or_pattern: "undian berhadiah resmi", category_type: "KATA_PEMICU", weight_score: 20 },
  { keyword_or_pattern: "daftar pakai nik", category_type: "KATA_PEMICU", weight_score: 22 },
  { keyword_or_pattern: "sebarkan ke semua grup", category_type: "KATA_PEMICU", weight_score: 22 },
  { keyword_or_pattern: "langsung cair hari ini", category_type: "KATA_PEMICU", weight_score: 20 },
  { keyword_or_pattern: "obat ajaib sembuh total", category_type: "KATA_PEMICU", weight_score: 25 },
  { keyword_or_pattern: "darurat nasional segera", category_type: "KATA_PEMICU", weight_score: 20 },

  // 6 domain shortener umum
  { keyword_or_pattern: "bit.ly", category_type: "URL_SHORTENER", weight_score: 20 },
  { keyword_or_pattern: "tinyurl.com", category_type: "URL_SHORTENER", weight_score: 20 },
  { keyword_or_pattern: "s.id", category_type: "URL_SHORTENER", weight_score: 18 },
  { keyword_or_pattern: "cutt.ly", category_type: "URL_SHORTENER", weight_score: 20 },
  { keyword_or_pattern: "t.co", category_type: "URL_SHORTENER", weight_score: 15 },
  { keyword_or_pattern: "rb.gy", category_type: "URL_SHORTENER", weight_score: 20 },

  // 10 domain resmi rujukan typosquatting
  { keyword_or_pattern: "kompas.com", category_type: "DOMAIN_RESMI", weight_score: 35 },
  { keyword_or_pattern: "tempo.co", category_type: "DOMAIN_RESMI", weight_score: 35 },
  { keyword_or_pattern: "detik.com", category_type: "DOMAIN_RESMI", weight_score: 35 },
  { keyword_or_pattern: "antaranews.com", category_type: "DOMAIN_RESMI", weight_score: 35 },
  { keyword_or_pattern: "cnnindonesia.com", category_type: "DOMAIN_RESMI", weight_score: 35 },
  { keyword_or_pattern: "kemkes.go.id", category_type: "DOMAIN_RESMI", weight_score: 40 },
  { keyword_or_pattern: "komdigi.go.id", category_type: "DOMAIN_RESMI", weight_score: 40 },
  { keyword_or_pattern: "bmkg.go.id", category_type: "DOMAIN_RESMI", weight_score: 40 },
  { keyword_or_pattern: "bi.go.id", category_type: "DOMAIN_RESMI", weight_score: 40 },
  { keyword_or_pattern: "bpom.go.id", category_type: "DOMAIN_RESMI", weight_score: 40 }
];

export const SEED_OFFICIAL_ACCOUNTS: Array<{
  entity_name: string;
  entity_category: OfficialAccountRecord["entity_category"];
  platform: OfficialAccountRecord["platform"];
  official_handle: string;
  official_url: string;
  description: string;
}> = [
  {
    entity_name: "Kementerian Kesehatan RI",
    entity_category: "Kesehatan",
    platform: "Instagram",
    official_handle: "@kemenkes_ri",
    official_url: "https://www.instagram.com/kemenkes_ri/",
    description: "Kanal resmi informasi kebijakan kesehatan, imunisasi, dan layanan Kemenkes RI."
  },
  {
    entity_name: "Kementerian Komunikasi dan Digital RI",
    entity_category: "Pemerintah",
    platform: "X",
    official_handle: "@kemkomdigi",
    official_url: "https://komdigi.go.id",
    description: "Portal dan kanal resmi informasi kebijakan komunikasi, digital, serta klarifikasi isu hoaks."
  },
  {
    entity_name: "BMKG Indonesia",
    entity_category: "Layanan Publik",
    platform: "X",
    official_handle: "@infoBMKG",
    official_url: "https://www.bmkg.go.id",
    description: "Informasi resmi cuaca, peringatan dini iklim, gempa bumi, dan tsunami di Indonesia."
  },
  {
    entity_name: "Bank Indonesia",
    entity_category: "Keuangan",
    platform: "Instagram",
    official_handle: "@bank_indonesia",
    official_url: "https://www.bi.go.id",
    description: "Kanal resmi Bank Sentral Republik Indonesia untuk kebijakan moneter, sistem pembayaran, dan rupiah."
  },
  {
    entity_name: "BPOM RI",
    entity_category: "Kesehatan",
    platform: "Instagram",
    official_handle: "@bpom_ri",
    official_url: "https://www.pom.go.id",
    description: "Badan Pengawas Obat dan Makanan RI untuk cek izin edar obat, kosmetik, dan pangan olahan."
  },
  {
    entity_name: "Otoritas Jasa Keuangan (OJK)",
    entity_category: "Keuangan",
    platform: "Instagram",
    official_handle: "@ojkindonesia",
    official_url: "https://ojk.go.id",
    description: "Informasi legalitas lembaga jasa keuangan, daftar pinjaman daring berizin, dan edukasi konsumen."
  },
  {
    entity_name: "BPJS Kesehatan RI",
    entity_category: "Layanan Publik",
    platform: "Instagram",
    official_handle: "@bpjskesehatan_ri",
    official_url: "https://www.bpjs-kesehatan.go.id",
    description: "Layanan resmi Program Jaminan Kesehatan Nasional (JKN) dan informasi kepesertaan."
  },
  {
    entity_name: "LKBN ANTARA",
    entity_category: "Media Pers",
    platform: "Situs Web",
    official_handle: "antaranews.com",
    official_url: "https://www.antaranews.com",
    description: "Kantor Berita Nasional Indonesia terverifikasi Dewan Pers."
  },
  {
    entity_name: "Kompas.com",
    entity_category: "Media Pers",
    platform: "Situs Web",
    official_handle: "kompas.com",
    official_url: "https://www.kompas.com",
    description: "Media berita nasional terverifikasi administrasi dan faktual oleh Dewan Pers."
  },
  {
    entity_name: "Tempo.co",
    entity_category: "Media Pers",
    platform: "Situs Web",
    official_handle: "tempo.co",
    official_url: "https://www.tempo.co",
    description: "Media berita investigatif dan rubrik cek fakta nasional terverifikasi Dewan Pers."
  }
];

export const SEED_REPOSITORIES: SeedRepositoryInput[] = [
  {
    report_code: "VLD-20261201-0001",
    platform: "Instagram",
    source_account: "@bank_indonesia",
    source_url: "https://www.bi.go.id/id/publikasi/ruang-media/news-release/default.aspx",
    claim_title: "Layanan penukaran uang pecahan baru melalui aplikasi PINTAR Bank Indonesia bebas biaya administrasi",
    claim_text:
      "Bank Indonesia membuka layanan penukaran uang rupiah layak edar melalui laman pintar.bi.go.id tanpa pungutan biaya administrasi di lokasi kas keliling resmi.",
    category_status: "TERVERIFIKASI",
    risk_score: 6,
    detected_triggers: [],
    verification_summary:
      "Isi klaim sesuai dengan pengumuman resmi Bank Indonesia. Pemesanan jadwal kas keliling dilakukan gratis melalui portal pintar.bi.go.id dengan membawa KTP asli sesuai jadwal pemesanan.",
    evidence_links: [
      "https://www.bi.go.id/id/publikasi/ruang-media/news-release/default.aspx",
      "https://pintar.bi.go.id/"
    ],
    check_count: 142,
    is_published: true,
    hoursAgo: 72
  },
  {
    report_code: "VLD-20261202-0001",
    platform: "TikTok",
    source_account: "@kabar_cuaca_viral",
    source_url: "https://www.tiktok.com/@kabar_cuaca_viral/video/740000112233",
    claim_title: "Video banjir bandang besar diklaim terjadi di wilayah Jakarta Utara pagi ini",
    claim_text:
      "Rekaman luapan air deras di jalan raya beredar dengan narasi bahwa tanggul laut Jakarta Utara jebol pagi ini sehingga warga diminta segera mengungsi.",
    category_status: "KONTEKS_KELIRU",
    risk_score: 54,
    detected_triggers: [
      {
        type: "KATA_PEMICU",
        label: "Pola narasi pemicu: darurat nasional segera",
        detail: "Narasi mendorong kepanikan tanpa menyertakan laporan resmi BPBD atau BMKG.",
        weight: 20
      }
    ],
    verification_summary:
      "Penelusuran gambar terbalik dan arsip berita membuktikan video tersebut adalah rekaman banjir bandang di daerah lain pada tahun 2022, bukan peristiwa di Jakarta Utara. BMKG dan BPBD DKI Jakarta juga tidak mengeluarkan peringatan tanggul jebol pada tanggal klaim beredar.",
    evidence_links: [
      "https://www.bmkg.go.id/",
      "https://www.antaranews.com/cek-fakta"
    ],
    check_count: 98,
    is_published: true,
    hoursAgo: 56
  },
  {
    report_code: "VLD-20261203-0001",
    platform: "WhatsApp",
    source_account: "Pesan Berantai Grup Warga",
    source_url: "",
    claim_title: "Pesan berantai menyebut potongan iuran BPJS Kesehatan naik dua kali lipat mulai minggu depan",
    claim_text:
      "Info A1 iuran BPJS Kesehatan kelas 1, 2, dan 3 otomatis naik dua kali lipat mulai minggu depan bagi seluruh peserta mandiri, sebarkan ke semua grup keluarga.",
    category_status: "MENYESATKAN",
    risk_score: 68,
    detected_triggers: [
      {
        type: "KATA_PEMICU",
        label: "Pola narasi pemicu: info a1",
        detail: "Menggunakan frasa khas pesan berantai tanpa dokumen regulasi.",
        weight: 20
      },
      {
        type: "KATA_PEMICU",
        label: "Pola narasi pemicu: sebarkan ke semua grup",
        detail: "Ajakan menyebarkan pesan secara berantai tanpa verifikasi.",
        weight: 22
      }
    ],
    verification_summary:
      "Klaim memelintir pemberitaan tentang kajian penyesuaian manfaat Kelas Rawat Inap Standar (KRIS). Hingga laporan ini diverifikasi, tarif iuran JKN masih mengacu pada Peraturan Presiden yang berlaku dan tidak ada kenaikan otomatis dua kali lipat.",
    evidence_links: [
      "https://www.bpjs-kesehatan.go.id/",
      "https://www.kompas.com/cekfakta"
    ],
    check_count: 184,
    is_published: true,
    hoursAgo: 40
  },
  {
    report_code: "VLD-20261204-0001",
    platform: "Facebook",
    source_account: "Info Bansos Kemkes Resmi 2026",
    source_url: "https://kemkes-go-id.bantuan-warga.example/daftar",
    claim_title: "Tautan pendaftaran bantuan tunai kesehatan Rp2,5 juta mencatut Kementerian Kesehatan",
    claim_text:
      "Bantuan dana gratis Rp2,5 juta dari Kementerian Kesehatan langsung cair hari ini. Daftar pakai NIK dan nomor rekening pada tautan pendaftaran sebelum batas waktu hari ini berakhir.",
    category_status: "MANIPULASI",
    risk_score: 92,
    detected_triggers: [
      {
        type: "TYPOSQUATTING",
        label: "Indikasi domain tiruan: kemkes-go-id.bantuan-warga.example",
        detail: "Domain menyerupai kemkes.go.id tetapi bukan alamat resmi pemerintah.",
        weight: 40,
        officialReferenceUrl: "https://kemkes.go.id"
      },
      {
        type: "AKUN_TIRUAN",
        label: "Indikasi akun tiruan: Info Bansos Kemkes Resmi 2026",
        detail: "Mencatut nama instansi kesehatan tanpa menggunakan kanal resmi @kemenkes_ri.",
        weight: 28,
        officialReferenceUrl: "https://www.instagram.com/kemenkes_ri/",
        officialHandle: "@kemenkes_ri"
      }
    ],
    verification_summary:
      "Kementerian Kesehatan RI tidak pernah menyelenggarakan program bantuan tunai dengan formulir pengumpulan NIK dan nomor rekening melalui domain di luar go.id. Tautan pada klaim ini terindikasi situs tiruan pencatut nama instansi.",
    evidence_links: [
      "https://kemkes.go.id/",
      "https://komdigi.go.id/"
    ],
    check_count: 263,
    is_published: true,
    hoursAgo: 26
  },
  {
    report_code: "VLD-20261205-0001",
    platform: "X",
    source_account: "@parodi_berita_kota",
    source_url: "https://x.com/parodi_berita_kota/status/1900123456789",
    claim_title: "Unggahan menyebut pemerintah mewajibkan SIM khusus bagi pejalan kaki di trotoar protokol",
    claim_text:
      "Mulai bulan depan seluruh pejalan kaki yang melintas di trotoar jalan protokol wajib memiliki Surat Izin Berjalan dan mengikuti ujian praktik menyebrang.",
    category_status: "SATIRE",
    risk_score: 34,
    detected_triggers: [
      {
        type: "TANPA_SUMBER",
        label: "Klaim tanpa tautan atau rujukan primer",
        detail: "Tidak disertai nomor peraturan atau rilis resmi instansi perhubungan.",
        weight: 10
      }
    ],
    verification_summary:
      "Unggahan tersebut berasal dari akun parodi yang secara terbuka mencantumkan label humor di profilnya. Tangkapan layar cuitan beredar ulang di grup percakapan tanpa keterangan parodi sehingga sebagian pembaca mengiranya aturan resmi.",
    evidence_links: [
      "https://www.tempo.co/cekfakta",
      "https://www.antaranews.com/cek-fakta"
    ],
    check_count: 64,
    is_published: true,
    hoursAgo: 18
  },
  {
    report_code: "VLD-20261206-0001",
    platform: "YouTube",
    source_account: "Catatan Tambang Nusantara",
    source_url: "https://www.youtube.com/watch?v=exampleClaim2026",
    claim_title: "Klaim temuan cadangan litium baru sebesar 12 juta ton di wilayah timur Indonesia",
    claim_text:
      "Sebuah potongan video diskusi menyebut survei geologi baru menemukan cadangan litium 12 juta ton siap tambang tahun depan di kawasan timur Indonesia.",
    category_status: "BELUM_TERVERIFIKASI",
    risk_score: 28,
    detected_triggers: [
      {
        type: "TANPA_SUMBER",
        label: "Klaim tanpa tautan atau rujukan primer",
        detail: "Belum ada publikasi data cadangan resmi dari Badan Geologi.",
        weight: 10
      }
    ],
    verification_summary:
      "Hingga verifikasi ini dicatat, Badan Geologi Kementerian ESDM belum menerbitkan laporan neraca sumber daya yang mengonfirmasi angka 12 juta ton cadangan siap tambang. Redaksi menandai klaim ini belum terverifikasi sambil menunggu publikasi data teknis resmi.",
    evidence_links: [
      "https://www.esdm.go.id/",
      "https://www.antaranews.com/"
    ],
    check_count: 41,
    is_published: true,
    hoursAgo: 8
  }
];

export interface FallbackStore {
  repositories: RepositoryRecord[];
  userChecks: UserCheckRecord[];
  patterns: HeuristicPatternRecord[];
  officialAccounts: OfficialAccountRecord[];
  rightOfReplies: RightOfReplyRecord[];
  brokenLinkReports: BrokenLinkReportRecord[];
  auditLogs: AdminAuditLogRecord[];
  nextIds: {
    repo: number;
    check: number;
    pattern: number;
    account: number;
    reply: number;
    broken: number;
    audit: number;
  };
}

export function createInitialFallbackStore(): FallbackStore {
  const now = Date.now();
  const patterns: HeuristicPatternRecord[] = SEED_HEURISTIC_PATTERNS.map((p, idx) => ({
    id: idx + 1,
    keyword_or_pattern: p.keyword_or_pattern,
    category_type: p.category_type,
    weight_score: p.weight_score,
    is_active: true,
    created_at: new Date(now - 86400_000 * 10).toISOString()
  }));

  const officialAccounts: OfficialAccountRecord[] = SEED_OFFICIAL_ACCOUNTS.map(
    (acc, idx) => ({
      id: idx + 1,
      entity_name: acc.entity_name,
      entity_category: acc.entity_category,
      platform: acc.platform,
      official_handle: acc.official_handle,
      official_url: acc.official_url,
      description: acc.description,
      is_verified: true,
      created_at: new Date(now - 86400_000 * 10).toISOString()
    })
  );

  const publishedRepos: RepositoryRecord[] = SEED_REPOSITORIES.map((item, idx) => {
    const ts = new Date(now - (item.hoursAgo ?? 24) * 3600_000).toISOString();
    return {
      id: idx + 1,
      report_code: item.report_code,
      platform: item.platform,
      source_account: item.source_account,
      source_url: item.source_url || null,
      claim_title: item.claim_title,
      claim_text: item.claim_text,
      normalized_fingerprint: buildNormalizedFingerprint(
        item.claim_title,
        item.claim_text
      ),
      category_status: item.category_status,
      risk_score: item.risk_score,
      detected_triggers: item.detected_triggers,
      verification_summary: item.verification_summary,
      evidence_links: item.evidence_links,
      check_count: item.check_count,
      is_published: item.is_published,
      created_at: ts,
      updated_at: ts
    };
  });

  // Add 3 unpublished moderation queue items (including 2 duplicates to showcase Merge Queue & Trending Alert)
  const queueTitle = "Undian berhadiah saldo e-wallet Rp5 juta mengatasnamakan Bank Indonesia";
  const queueTextA =
    "Bantuan dana gratis & undian berhadiah resmi Bank Indonesia langsung cair hari ini. Klik tautan sekarang di https://bit.ly/klaim-hadiah-bi sebelum batas waktu hari ini habis!";
  const queueTextB =
    "b4ntuan dana gr4tis dan undian berhadiah resmi bank indonesia langsung cair hari ini yg mau klik tautan sekarang di https://bit.ly/klaim-hadiah-bi jgn sampai telat";

  const queueItems: RepositoryRecord[] = [
    {
      id: 7,
      report_code: "VLD-20261206-0002",
      platform: "WhatsApp",
      source_account: "CS Bank Indonesia Resmi",
      source_url: "https://bit.ly/klaim-hadiah-bi",
      claim_title: queueTitle,
      claim_text: queueTextA,
      normalized_fingerprint: buildNormalizedFingerprint(queueTitle, queueTextA),
      category_status: "BELUM_TERVERIFIKASI",
      risk_score: 88,
      detected_triggers: [
        {
          type: "URL_SHORTENER",
          label: "Tautan pemendek URL terdeteksi (bit.ly)",
          detail: "Tautan tujuan asli disembunyikan di balik pemendek URL.",
          weight: 20
        },
        {
          type: "AKUN_TIRUAN",
          label: "Indikasi akun tiruan: CS Bank Indonesia Resmi",
          detail: "Handle tidak cocok dengan kanal resmi @bank_indonesia.",
          weight: 28,
          officialReferenceUrl: "https://www.bi.go.id",
          officialHandle: "@bank_indonesia"
        }
      ],
      verification_summary: null,
      evidence_links: [],
      check_count: 14,
      is_published: false,
      created_at: new Date(now - 3 * 3600_000).toISOString(),
      updated_at: new Date(now - 3600_000).toISOString()
    },
    {
      id: 8,
      report_code: "VLD-20261206-0003",
      platform: "Facebook",
      source_account: "Layanan Hadiah BI 2026",
      source_url: "https://bit.ly/klaim-hadiah-bi",
      claim_title: "Undian berhadiah saldo e-wallet 5 juta atas nama Bank Indonesia",
      claim_text: queueTextB,
      normalized_fingerprint: buildNormalizedFingerprint(
        "Undian berhadiah saldo e-wallet 5 juta atas nama Bank Indonesia",
        queueTextB
      ),
      category_status: "BELUM_TERVERIFIKASI",
      risk_score: 84,
      detected_triggers: [
        {
          type: "URL_SHORTENER",
          label: "Tautan pemendek URL terdeteksi (bit.ly)",
          detail: "Tautan tujuan asli disembunyikan di balik pemendek URL.",
          weight: 20
        }
      ],
      verification_summary: null,
      evidence_links: [],
      check_count: 7,
      is_published: false,
      created_at: new Date(now - 2 * 3600_000).toISOString(),
      updated_at: new Date(now - 1800_000).toISOString()
    }
  ];

  const repositories = [...publishedRepos, ...queueItems];

  // Recent user checks to drive Trending 24h alert on queue item #7
  const userChecks: UserCheckRecord[] = [];
  let checkId = 1;
  for (let i = 0; i < 8; i += 1) {
    userChecks.push({
      id: checkId++,
      repository_id: 7,
      submitted_text: queueTextA,
      submitted_url: "https://bit.ly/klaim-hadiah-bi",
      submitted_account: "CS Bank Indonesia Resmi",
      platform: "WhatsApp",
      initial_risk_score: 88,
      checked_at: new Date(now - (i + 1) * 900_000).toISOString()
    });
  }
  for (let i = 0; i < 4; i += 1) {
    userChecks.push({
      id: checkId++,
      repository_id: 4,
      submitted_text: publishedRepos[3].claim_text,
      submitted_url: publishedRepos[3].source_url,
      submitted_account: publishedRepos[3].source_account,
      platform: "Facebook",
      initial_risk_score: 92,
      checked_at: new Date(now - (i + 2) * 3600_000).toISOString()
    });
  }

  const rightOfReplies: RightOfReplyRecord[] = [
    {
      id: 1,
      repository_id: 6,
      sender_name: "Sekretariat Forum Energi Nusantara",
      sender_contact: "humas@forumenergi.example",
      clarification_text:
        "Pernyataan narasumber pada menit ke-14 merujuk pada estimasi potensi awal sumber daya hipotetik, bukan cadangan terbukti siap tambang. Kami melampirkan transkrip utuh diskusi untuk pelurusan konteks.",
      supporting_evidence_url: "https://www.esdm.go.id/",
      review_status: "DITERIMA_DAN_DIKOREKSI",
      admin_note: "Klarifikasi dicatat pada ringkasan verifikasi arsip terkait.",
      submitted_at: new Date(now - 12 * 3600_000).toISOString()
    }
  ];

  const brokenLinkReports: BrokenLinkReportRecord[] = [
    {
      id: 1,
      repository_id: 5,
      broken_url: "https://www.tempo.co/cekfakta",
      visitor_note: "Halaman rujukan dialihkan ke indeks utama rubrik cek fakta.",
      status: "TERBUKA",
      reported_at: new Date(now - 5 * 3600_000).toISOString()
    }
  ];

  const auditLogs: AdminAuditLogRecord[] = [
    {
      id: 1,
      action_type: "PUBLISH_REPORT",
      target_entity: "verified_repository",
      target_id: "VLD-20261204-0001",
      action_detail: "Menerbitkan laporan status MANIPULASI dengan 2 tautan bukti resmi.",
      ip_hash: "fallback-seed",
      created_at: new Date(now - 26 * 3600_000).toISOString()
    },
    {
      id: 2,
      action_type: "REVIEW_RIGHT_OF_REPLY",
      target_entity: "right_of_reply",
      target_id: "1",
      action_detail: "Menandai pengajuan Hak Jawab #1 sebagai DITERIMA_DAN_DIKOREKSI.",
      ip_hash: "fallback-seed",
      created_at: new Date(now - 10 * 3600_000).toISOString()
    }
  ];

  return {
    repositories,
    userChecks,
    patterns,
    officialAccounts,
    rightOfReplies,
    brokenLinkReports,
    auditLogs,
    nextIds: {
      repo: repositories.length + 1,
      check: userChecks.length + 1,
      pattern: patterns.length + 1,
      account: officialAccounts.length + 1,
      reply: rightOfReplies.length + 1,
      broken: brokenLinkReports.length + 1,
      audit: auditLogs.length + 1
    }
  };
}

