"use client";

import { BookOpenText, Loader2, Sparkles, UploadCloud } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/**
 * Empty state onboarding pengguna baru (akun tanpa materi).
 * Dua pilihan aksi: unggah materi pertama, atau muat materi contoh
 * (2 mata kuliah + kartu jatuh tempo) khusus ke akun userId pengguna.
 */
export function OnboardingEmpty({
  onStartUpload,
  onLoadDemo,
  loadingDemo,
}: {
  onStartUpload: () => void;
  onLoadDemo: () => void;
  loadingDemo: boolean;
}) {
  return (
    <Card className="gap-0 rounded-xl border-line p-6 text-center shadow-xs sm:p-10">
      <span
        className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-line bg-canvas"
        aria-hidden="true"
      >
        <BookOpenText className="size-6 text-ink-soft" />
      </span>

      <h2 className="mt-4 text-xl font-bold tracking-tight text-ink sm:text-2xl">
        Belum ada materi di akunmu
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
        Mulai dengan mengunggah foto catatan, slide, atau PDF kuliah — AI 1
        akan mengubahnya menjadi flashcard. Atau muat materi contoh dulu
        untuk mencoba seluruh alur MemoLoop.
      </p>

      <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
        <Button
          type="button"
          size="lg"
          onClick={onStartUpload}
          className="h-11 rounded-lg px-5"
        >
          <UploadCloud className="size-4" aria-hidden="true" />
          Unggah materi pertama
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={onLoadDemo}
          disabled={loadingDemo}
          className="h-11 rounded-lg border-line px-5"
        >
          {loadingDemo ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="size-4" aria-hidden="true" />
          )}
          {loadingDemo ? "Memuat materi contoh…" : "Muat materi contoh untuk latihan"}
        </Button>
      </div>

      <p className="mt-5 text-xs leading-relaxed text-ink-soft">
        Semua materi tersimpan aman di akunmu, terisolasi dari mahasiswa
        lain, dan bisa kamu hapus kapan saja.
      </p>
    </Card>
  );
}
