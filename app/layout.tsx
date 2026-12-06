import type { Metadata } from "next";
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ToastProvider";
import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-newsreader",
  display: "swap"
});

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
    default: "TilikFakta | Validator Konten, Arsip Cek Fakta & Direktori Resmi",
    template: "%s | TilikFakta"
  },
  description:
    "Portal publik untuk memeriksa klaim media sosial, mencocokkan akun resmi, menelusuri arsip cek fakta, dan berlatih literasi digital.",
  openGraph: {
    title: "TilikFakta | Portal Validator Konten & Arsip Cek Fakta Publik",
    description:
      "Periksa klaim media sosial, telusuri arsip cek fakta berbukti ganda, dan cocokkan akun resmi instansi Indonesia.",
    type: "website",
    locale: "id_ID",
    siteName: "TilikFakta"
  },
  twitter: {
    card: "summary_large_image",
    title: "TilikFakta | Portal Validator Konten & Arsip Cek Fakta",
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
      className={
        newsreader.variable +
        " " +
        plusJakartaSans.variable +
        " " +
        jetbrainsMono.variable
      }
    >
      <body className="font-sans bg-newsprint text-ink min-h-screen antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}

