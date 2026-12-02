import type { Flashcard, Rating } from "./types";

/**
 * Utilitas sesi tinjau interaktif (Fase 3 · AI 2 · Refine processes).
 * Menampung tipe hasil tinjauan per sesi, urutan tombol penilaian,
 * serta bantuan estimasi waktu dan format durasi.
 */

/** Urutan tombol penilaian — juga dipakai pintasan keyboard 1–4. */
export const RATING_ORDER: Rating[] = ["Lagi", "Sulit", "Baik", "Mudah"];

/** Estimasi detik per kartu bila kartu belum punya riwayat respons. */
export const DEFAULT_ESTIMATED_SECONDS = 20;

/** Hasil satu kartu di dalam sesi tinjau (state layar, tidak dipersist). */
export interface SessionReviewResult {
  cardId: string;
  question: string;
  courseName: string;
  rating: Rating;
  responseSeconds: number;
  intervalBefore: number;
  intervalAfter: number;
}

/** Estimasi sisa menit belajar dari kartu yang masih menunggu di sesi. */
export function estimateRemainingMinutes(
  remainingCards: Array<Pick<Flashcard, "lastResponseSeconds">>
): number {
  if (remainingCards.length === 0) return 0;
  const totalSeconds = remainingCards.reduce(
    (sum, card) => sum + (card.lastResponseSeconds ?? DEFAULT_ESTIMATED_SECONDS),
    0
  );
  return Math.max(1, Math.round(totalSeconds / 60));
}

/** "X menit Y detik" / "Y detik" dari total detik. */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds} detik`;
  return `${minutes} menit ${seconds} detik`;
}
