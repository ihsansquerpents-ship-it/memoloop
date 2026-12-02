import type {
  Course as CourseDB,
  Flashcard as FlashcardDB,
  ReviewLog as ReviewLogDB,
  User as UserDB,
} from "@prisma/client";

import { addDaysISO } from "@/lib/dates";
import type {
  Course,
  Flashcard,
  Rating,
  ReviewLog,
  UserProfile,
} from "@/lib/types";

/**
 * Serialisasi baris database → tipe klien MemoLoop.
 * Konvensi tanggal: examDate & nextReviewDate disimpan sebagai DateTime
 * tengah malam UTC dan dikirim sebagai string YYYY-MM-DD; createdAt &
 * reviewedAt sebagai ISO datetime penuh. Dengan begitu seluruh layar
 * fase sebelumnya tetap bekerja tanpa perubahan tipe.
 */

/** Date → "YYYY-MM-DD" berdasar UTC (tanggal disimpan tengah malam UTC). */
export function toISODateUTC(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" → Date tengah malam UTC (round-trip stabil). */
export function parseISODateUTC(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

/** Tanggal hari ini (YYYY-MM-DD) menurut zona Asia/Jakarta. */
export function todayJakartaISO(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}

/** Tambah hari pada string tanggal server (matematis murni). */
export function addServerDays(isoDate: string, days: number): string {
  return addDaysISO(isoDate, days);
}

export function serializeProfile(
  user: Pick<UserDB, "name" | "dailyTarget" | "reminderActive" | "reminderTime">
): UserProfile {
  return {
    name: user.name,
    dailyTarget: user.dailyTarget,
    reminderActive: user.reminderActive,
    reminderTime: user.reminderTime,
  };
}

export function serializeCourse(course: CourseDB): Course {
  return {
    id: course.id,
    name: course.name,
    examDate: course.examDate ? toISODateUTC(course.examDate) : "",
  };
}

export function serializeCard(card: FlashcardDB): Flashcard {
  return {
    id: card.id,
    courseId: card.courseId,
    topic: card.topic,
    question: card.question,
    answer: card.answer,
    intervalDays: card.intervalDays,
    nextReviewDate: toISODateUTC(card.nextReviewDate),
    correctCount: card.correctCount,
    wrongCount: card.wrongCount,
    needsCheck: card.needsCheck,
    lastResponseSeconds: card.lastResponseSeconds,
    createdAt: card.createdAt.toISOString(),
  };
}

export function serializeLog(log: ReviewLogDB): ReviewLog {
  return {
    id: log.id,
    cardId: log.cardId,
    reviewedAt: log.reviewedAt.toISOString(),
    rating: log.rating as Rating,
    responseSeconds: log.responseSeconds,
    intervalBefore: log.intervalBefore,
    intervalAfter: log.intervalAfter,
  };
}
