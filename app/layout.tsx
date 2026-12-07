import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ToastProvider";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta-sans",
  display: "swap"
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap"
});

export const metadata: Metadata = {
  title: {
    default: "TilikFakta | Platform Verifikasi Klaim & Forensik Digital",
    template: "%s | TilikFakta"
  },
  description:
    "Platform publik untuk memvalidasi klaim media sosial, memeriksa tautan mencurigakan, mencocokkan akun resmi, dan menelusuri arsip cek fakta.",
  openGraph: {
    title: "TilikFakta | Platform Verifikasi Klaim & Forensik Digital",
    description:
      "Validasi klaim media sosial dalam hitungan detik. Cocokkan pesan berantai, tautan mencurigakan, dan akun resmi terhadap repository terkurasi.",
    type: "website",
    locale: "id_ID",
    siteName: "TilikFakta"
  },
  twitter: {
    card: "summary_large_image",
    title: "TilikFakta | Platform Verifikasi Klaim & Forensik Digital",
    description:
      "Periksa klaim media sosial, telusuri arsip cek fakta berbukti ganda, dan cocokkan akun resmi."
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={plusJakartaSans.variable + " " + jetbrainsMono.variable}
    >
      <body className="font-sans bg-canvas text-obsidian min-h-screen antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
