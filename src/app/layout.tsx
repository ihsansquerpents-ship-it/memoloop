import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MemoLoop — Flashcard Pengulangan Berjarak",
  description:
    "MemoLoop mengubah catatan kuliah menjadi flashcard, menjadwalkan pengulangannya secara adaptif, dan memberi rekomendasi belajar harian agar materi tetap diingat.",
  keywords: [
    "MemoLoop",
    "flashcard",
    "spaced repetition",
    "pengulangan berjarak",
    "belajar mahasiswa",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
