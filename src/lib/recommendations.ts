import { daysBetweenISO } from "./dates";
import type { Course, Flashcard, Recommendation } from "./types";

/**
 * Mesin rekomendasi harian (AI 3 · Personalized recommendations).
 * Disusun dari pola belajar pengguna sendiri: kartu yang sering salah,
 * kartu jatuh tempo, dan jarak ke jadwal ujian.
 * Tidak membandingkan pengguna dengan mahasiswa lain.
 */

interface TopicGroup {
  courseId: string;
  courseName: string;
  topic: string;
  cards: Flashcard[];
  wrongCount: number;
  dueCount: number;
  attentionCards: Flashcard[];
  avgInterval: number;
  daysToExam: number | null;
  score: number;
}

function groupCardsByTopic(courses: Course[], cards: Flashcard[], today: string): TopicGroup[] {
  const groups: TopicGroup[] = [];

  for (const course of courses) {
    const courseCards = cards.filter((card) => card.courseId === course.id);
    const topics = Array.from(new Set(courseCards.map((card) => card.topic)));

    for (const topic of topics) {
      const topicCards = courseCards.filter((card) => card.topic === topic);
      const dueCards = topicCards.filter((card) => card.nextReviewDate <= today);
      const wrongCount = topicCards.reduce((sum, card) => sum + card.wrongCount, 0);
      const attentionCards = topicCards.filter(
        (card) => card.nextReviewDate <= today || card.wrongCount > 0 || card.needsCheck
      );
      if (attentionCards.length === 0) continue;

      const avgInterval =
        topicCards.reduce((sum, card) => sum + card.intervalDays, 0) / topicCards.length;
      const daysToExam = daysBetweenISO(today, course.examDate);
      const examDays = daysToExam >= 0 ? daysToExam : null;

      const examBonus =
        examDays === null ? 0 : examDays <= 7 ? (8 - examDays) * 2 : 1;
      const score = wrongCount * 4 + dueCards.length * 2 + examBonus;

      groups.push({
        courseId: course.id,
        courseName: course.name,
        topic,
        cards: topicCards,
        wrongCount,
        dueCount: dueCards.length,
        attentionCards,
        avgInterval,
        daysToExam: examDays,
        score,
      });
    }
  }

  return groups.sort((a, b) => b.score - a.score);
}

function buildReason(group: TopicGroup): string {
  const facts: string[] = [];

  if (group.wrongCount >= 2) {
    facts.push(`kamu sudah ${group.wrongCount} kali salah menjawab kartu topik ini`);
  } else if (group.wrongCount === 1) {
    facts.push("kamu pernah salah menjawab kartu topik ini");
  }

  if (group.dueCount > 0) {
    facts.push(`${group.dueCount} kartu jatuh tempo hari ini`);
  }

  if (group.daysToExam !== null && group.daysToExam <= 7) {
    facts.push(`ujian ${group.courseName} tinggal ${group.daysToExam} hari lagi`);
  } else if (group.daysToExam !== null) {
    facts.push(`ujian ${group.courseName} masih ${group.daysToExam} hari lagi, diulang bertahap supaya kokoh`);
  } else if (group.avgInterval <= 3) {
    facts.push("kartu-kartunya masih di interval awal (1-3 hari)");
  }

  if (facts.length === 0) facts.push("topik ini aktif di daftar belajarmu hari ini");

  return `Kenapa: ${joinIndo(facts)}.`;
}

function joinIndo(parts: string[]): string {
  if (parts.length <= 1) return parts.join("");
  if (parts.length === 2) return `${parts[0]} dan ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, dan ${parts[parts.length - 1]}`;
}

/** Susun maksimal `limit` rekomendasi prioritas untuk hari ini. */
export function buildDailyRecommendations(
  courses: Course[],
  cards: Flashcard[],
  today: string,
  limit = 3
): Recommendation[] {
  const groups = groupCardsByTopic(courses, cards, today);

  return groups.slice(0, limit).map((group) => ({
    id: `${group.courseId}::${group.topic}`,
    courseId: group.courseId,
    courseName: group.courseName,
    topic: group.topic,
    cardIds: group.attentionCards.map((card) => card.id),
    reason: buildReason(group),
    wrongCount: group.wrongCount,
    dueCount: group.dueCount,
    daysToExam: group.daysToExam,
  }));
}
