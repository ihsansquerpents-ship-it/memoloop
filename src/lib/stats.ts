import { dateOfISODateTime, daysBetweenISO } from "./dates";
import { isCorrectRating } from "./spaced-repetition";
import type { Course, Flashcard, ReviewLog } from "./types";

/**
 * Statistik belajar untuk dasbor Beranda.
 * Semua angka dihitung dari data pengguna sendiri, tanpa perbandingan
 * dengan mahasiswa lain.
 */

export interface RetentionStats {
  /** Persentase kartu yang dijawab benar saat ditinjau ulang setelah 14 hari. */
  percent: number | null;
  correct: number;
  total: number;
}

const RETENTION_TARGET = 80;

/**
 * Indikator keberhasilan MemoLoop: retensi materi minimal 80%.
 * Dihitung dari log tinjauan pada kartu yang sudah mencapai interval
 * pengulangan >= 14 hari, atau kartu yang telah ditinjau ulang minimal
 * 3 kali — lalu diambil rasio penilaian Baik/Mudah.
 */
export function computeRetention(logs: ReviewLog[]): RetentionStats {
  if (logs.length === 0) {
    return { percent: null, correct: 0, total: 0 };
  }

  const reviewCounts = new Map<string, number>();
  for (const log of logs) {
    reviewCounts.set(log.cardId, (reviewCounts.get(log.cardId) ?? 0) + 1);
  }

  const relevant = logs.filter(
    (log) =>
      log.intervalBefore >= 14 || (reviewCounts.get(log.cardId) ?? 0) >= 3
  );
  if (relevant.length === 0) {
    return { percent: null, correct: 0, total: 0 };
  }

  const correct = relevant.filter((log) => isCorrectRating(log.rating)).length;
  return {
    percent: Math.round((correct / relevant.length) * 100),
    correct,
    total: relevant.length,
  };
}

export function getRetentionTarget(): number {
  return RETENTION_TARGET;
}

/** Jumlah kartu berbeda yang sudah ditinjau hari ini. */
export function computeReviewedToday(logs: ReviewLog[], today: string): number {
  const ids = new Set(
    logs.filter((log) => dateOfISODateTime(log.reviewedAt) === today).map((log) => log.cardId)
  );
  return ids.size;
}

export interface CourseStats {
  courseId: string;
  totalCards: number;
  dueCount: number;
  /** Persentase kartu yang sudah mencapai interval >= 7 hari. */
  masteryPercent: number;
  masteredCards: number;
  daysToExam: number | null;
  overdueCount: number;
}

export function computeCourseStats(
  course: Course,
  cards: Flashcard[],
  today: string
): CourseStats {
  const courseCards = cards.filter((card) => card.courseId === course.id);
  const dueCards = courseCards.filter((card) => card.nextReviewDate <= today);
  const overdue = courseCards.filter((card) => card.nextReviewDate < today);
  const mastered = courseCards.filter((card) => card.intervalDays >= 7);
  const days = daysBetweenISO(today, course.examDate);

  return {
    courseId: course.id,
    totalCards: courseCards.length,
    dueCount: dueCards.length,
    masteryPercent:
      courseCards.length === 0 ? 0 : Math.round((mastered.length / courseCards.length) * 100),
    masteredCards: mastered.length,
    daysToExam: days >= 0 ? days : null,
    overdueCount: overdue.length,
  };
}

export interface DueQueueItem {
  card: Flashcard;
  courseName: string;
  daysLate: number;
}

/** Antrean kartu jatuh tempo untuk hari ini, yang paling mendesak di atas. */
export function buildDueQueue(
  courses: Course[],
  cards: Flashcard[],
  today: string
): DueQueueItem[] {
  const courseNames = new Map(courses.map((course) => [course.id, course.name]));
  return cards
    .filter((card) => card.nextReviewDate <= today)
    .map((card) => ({
      card,
      courseName: courseNames.get(card.courseId) ?? "Mata kuliah",
      daysLate: daysBetweenISO(card.nextReviewDate, today),
    }))
    .sort((a, b) => {
      if (b.daysLate !== a.daysLate) return b.daysLate - a.daysLate;
      if (b.card.wrongCount !== a.card.wrongCount) return b.card.wrongCount - a.card.wrongCount;
      return a.card.nextReviewDate.localeCompare(b.card.nextReviewDate);
    });
}
