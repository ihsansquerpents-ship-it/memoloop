import type { Flashcard, Rating } from "./types";

/**
 * Logika penjadwalan pengulangan (AI 2 · Refine processes).
 * Tangga interval: 1 -> 3 -> 7 -> 14 hari.
 */

export const INTERVAL_LADDER = [1, 3, 7, 14] as const;
export type LadderStep = (typeof INTERVAL_LADDER)[number];

/** Jawaban dianggap benar bila rating Baik atau Mudah. */
export function isCorrectRating(rating: Rating): boolean {
  return rating === "Baik" || rating === "Mudah";
}

function ladderIndex(interval: number): number {
  const idx = INTERVAL_LADDER.indexOf(interval as LadderStep);
  return idx === -1 ? 0 : idx;
}

/**
 * Hitung interval berikutnya dari interval saat ini, rating, dan jarak ke ujian.
 * - "Lagi"  : interval direset ke 1 hari (kartu muncul lebih cepat).
 * - "Sulit" : interval bertahan di anak tangga saat ini.
 * - "Baik"  : naik satu anak tangga.
 * - "Mudah" : naik dua anak tangga.
 * - Ujian makin dekat: interval dipatok agar kartu tetap muncul sebelum ujian.
 */
export function computeNextInterval(
  currentInterval: number,
  rating: Rating,
  daysToExam: number | null
): number {
  if (rating === "Lagi") return 1;

  const idx = ladderIndex(currentInterval);
  let next: number;

  if (rating === "Sulit") {
    next = INTERVAL_LADDER[idx];
  } else if (rating === "Mudah") {
    next = INTERVAL_LADDER[Math.min(idx + 2, INTERVAL_LADDER.length - 1)];
  } else {
    next = INTERVAL_LADDER[Math.min(idx + 1, INTERVAL_LADDER.length - 1)];
  }

  if (daysToExam !== null && daysToExam >= 0) {
    if (daysToExam <= 2) next = Math.min(next, 1);
    else if (daysToExam <= 5) next = Math.min(next, 3);
    else if (daysToExam <= 9) next = Math.min(next, 7);
  }

  return next;
}

/** Tahap tangga yang paling dekat (dan tidak melebihi) sebuah interval. */
export function nearestLadderRung(intervalDays: number): LadderStep {
  let rung: LadderStep = INTERVAL_LADDER[0];
  for (const step of INTERVAL_LADDER) {
    if (step <= intervalDays) rung = step;
  }
  return rung;
}

/**
 * Penjelasan transparan untuk rekomendasi interval kartu yang sedang aktif.
 * Dipakai panel "Kenapa jadwal ini?" di sesi tinjau (Fase 3) dan berubah
 * dinamis mengikuti kondisi kartu: riwayat benar/salah, jarak ujian,
 * kecepatan respons terakhir, serta interval manual pilihan pengguna.
 */
export function explainScheduleRecommendation(
  card: Pick<
    Flashcard,
    "intervalDays" | "correctCount" | "wrongCount" | "lastResponseSeconds"
  >,
  daysToExam: number | null,
  recommendedInterval: number,
  isManual = false
): string {
  const parts: string[] = [];

  if (isManual) {
    parts.push(
      `kamu mengatur interval secara manual ke ${recommendedInterval} hari sehingga saran AI diganti pilihanmu`
    );
  } else if (card.correctCount >= 2) {
    if (recommendedInterval > card.intervalDays) {
      parts.push(
        `penguasaanmu sudah baik (${card.correctCount}x benar) sehingga interval diperpanjang ke tahap berikutnya (${recommendedInterval} hari)`
      );
    } else {
      parts.push(
        `penguasaanmu sudah baik (${card.correctCount}x benar) dan interval bertahan di ${recommendedInterval} hari`
      );
    }
  } else if (card.wrongCount > 0) {
    parts.push(
      `kartu ini sempat ${card.wrongCount}x salah dijawab sehingga interval dibuat pendek (${recommendedInterval} hari) agar ingatan diperkuat dulu`
    );
  } else if (recommendedInterval > card.intervalDays) {
    parts.push(
      `kartu masih di tahap awal, interval naik mengikuti tangga 1 → 3 → 7 → 14 ke ${recommendedInterval} hari`
    );
  } else {
    parts.push(
      `interval bertahan di ${recommendedInterval} hari sesuai tangga 1 → 3 → 7 → 14`
    );
  }

  if (daysToExam !== null && daysToExam >= 0 && daysToExam < 7) {
    parts.push(
      `ujian tinggal ${daysToExam} hari lagi sehingga interval dipersingkat agar materi matang sebelum ujian`
    );
  }

  if (card.lastResponseSeconds !== null && card.lastResponseSeconds >= 25) {
    parts.push(
      `respons terakhirmu ${card.lastResponseSeconds} detik (agak lama) sehingga kartu ini dipantau lebih ketat`
    );
  }

  return `Kenapa: ${parts.join(", ")}.`;
}

/**
 * Penjelasan transparan untuk keputusan penjadwalan (AI 2).
 * Dipakai pada panel "Kenapa jadwal ini?" di sesi tinjau.
 */
export function explainIntervalChange(
  card: Pick<Flashcard, "intervalDays" | "correctCount" | "wrongCount" | "lastResponseSeconds">,
  rating: Rating,
  nextInterval: number,
  daysToExam: number | null
): string {
  const parts: string[] = [];

  if (rating === "Lagi") {
    parts.push("kartu dijawab 'Lagi' sehingga interval kembali ke 1 hari");
  } else if (rating === "Sulit") {
    parts.push(`kartu terasa sulit sehingga interval bertahan di ${nextInterval} hari`);
  } else if (rating === "Mudah") {
    parts.push(`kartu dijawab 'Mudah' dan respons ${card.lastResponseSeconds ?? "-"} detik, interval naik ke ${nextInterval} hari`);
  } else {
    parts.push(`kartu dijawab 'Baik', interval naik ke ${nextInterval} hari`);
  }

  if (card.wrongCount > 0) {
    parts.push(`riwayat salah ${card.wrongCount}x membuat kartu ini tetap dipantau ketat`);
  }

  if (daysToExam !== null && daysToExam >= 0 && daysToExam <= 9) {
    parts.push(`ujian tinggal ${daysToExam} hari lagi sehingga interval tidak melebihi ${nextInterval} hari`);
  }

  return `Kenapa: ${parts.join(", ")}.`;
}
