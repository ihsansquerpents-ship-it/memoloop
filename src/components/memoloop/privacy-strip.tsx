"use client";

import { Lock } from "lucide-react";

export function PrivacyStrip({ onOpenPrivacy }: { onOpenPrivacy: () => void }) {
  return (
    <section
      aria-label="Catatan privasi"
      className="mt-2 flex flex-col gap-3 rounded-xl border border-line bg-card p-4 sm:flex-row sm:items-center sm:p-5"
    >
      <span
        className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas"
        aria-hidden="true"
      >
        <Lock className="size-4 text-ink-soft" />
      </span>
      <p className="flex-1 text-sm leading-relaxed text-ink-soft">
        Catatan dan riwayat belajarmu tersimpan aman di akun saya — bersifat
        pribadi, tidak dibandingkan dengan mahasiswa lain, dan bisa saya hapus
        kapan saja.{" "}
        <button
          type="button"
          onClick={onOpenPrivacy}
          className="font-semibold text-ink underline underline-offset-4 transition-opacity hover:opacity-70"
        >
          Kelola data dan hapus materi
        </button>
        .
      </p>
    </section>
  );
}
