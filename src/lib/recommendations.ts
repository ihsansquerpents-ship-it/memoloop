import { daysBetweenISO } from "./dates";
import type { Course, Flashcard, Recommendation } from "./types";

/**
 * Mesin rekomendasi prioritas harian (AI 3 · Personalized recommendations).
 * Menghubungkan status kartu (jatuh tempo, topik baru) dan riwayat belajar
 * (frekuensi salah dari sesi tinjau) plus kedekatan ujian menjadi skor
 * urgensi per topik. Dihitung murni dari data pengguna sendiri — tidak
 * membandingkan pengguna dengan mahasiswa lain.
 */

/** Kandidat topik yang disusun mesin. Sengaja melebihi 3 supaya tombol
 *  "Tolak" otomatis mengangkat topik prioritas berikutnya ke daftar 3 teratas. */
export const RECOMMENDATION_CANDIDATE_LIMIT = 8;

/** Jumlah baris rekomendasi yang ditampilkan di Beranda. */
export const RECOMMENDATION_DISPLAY_LIMIT = 3;

interface TopicGroup {
  courseId: string;
  courseName: string;
  topic: string;
  attentionCards: Flashcard[];
  wrongCount: number;
  dueCount: number;
  /** Hari keterlambatan kartu paling telat pada topik ini. */
  overdueDays: number;
  /** Kartu topik baru (interval 1, belum pernah ditinjau) yang jatuh tempo. */
  newCount: number;
  daysToExam: number | null;
  score: number;
}

/** Kartu belum pernah ditinjau sama sekali. */
function isNeverReviewed(card: Flashcard): boolean {
  return card.correctCount + card.wrongCount === 0;
}

/** Kartu topik baru: interval awal, belum pernah ditinjau, dan jatuh tempo —
 *  sudah waktunya pengulangan pertama. */
function isNewRepeatCard(card: Flashcard, today: string): boolean {
  return (
    card.intervalDays === 1 &&
    isNeverReviewed(card) &&
    card.nextReviewDate <= today
  );
}

/** Bobot urgensi ujian: makin dekat makin tinggi. */
function examUrgencyBonus(daysToExam: number | null): number {
  if (daysToExam === null || daysToExam < 0) return 0;
  if (daysToExam <= 7) return (8 - daysToExam) * 2;
  if (daysToExam <= 14) return 2;
  return 1;
}

/** Urutkan kartu dalam satu topik: paling telat dulu, lalu paling sering
 *  salah, lalu kartu baru (pengulangan pertama), lalu jadwal terdekat. */
function sortAttentionCards(cards: Flashcard[], today: string): Flashcard[] {
  return [...cards].sort((a, b) => {
    const lateA = Math.max(0, daysBetweenISO(a.nextReviewDate, today));
    const lateB = Math.max(0, daysBetweenISO(b.nextReviewDate, today));
    if (lateB !== lateA) return lateB - lateA;
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
    const freshA = isNeverReviewed(a) ? 0 : 1;
    const freshB = isNeverReviewed(b) ? 0 : 1;
    if (freshA !== freshB) return freshA - freshB;
    return a.nextReviewDate.localeCompare(b.nextReviewDate);
  });
}

function groupCardsByTopic(
  courses: Course[],
  cards: Flashcard[],
  today: string
): TopicGroup[] {
  const groups: TopicGroup[] = [];

  for (const course of courses) {
    const courseCards = cards.filter((card) => card.courseId === course.id);
    const topics = Array.from(new Set(courseCards.map((card) => card.topic)));

    for (const topic of topics) {
      const topicCards = courseCards.filter((card) => card.topic === topic);
      const dueCards = topicCards.filter(
        (card) => card.nextReviewDate <= today
      );
      const wrongCount = topicCards.reduce(
        (sum, card) => sum + card.wrongCount,
        0
      );
      const newCount = topicCards.filter((card) =>
        isNewRepeatCard(card, today)
      ).length;
      const overdueDays = dueCards.reduce(
        (max, card) =>
          Math.max(max, daysBetweenISO(card.nextReviewDate, today)),
        0
      );

      const attentionCards = sortAttentionCards(
        topicCards.filter(
          (card) =>
            card.nextReviewDate <= today ||
            card.wrongCount > 0 ||
            card.needsCheck
        ),
        today
      );
      if (attentionCards.length === 0) continue;

      const daysToExam = daysBetweenISO(today, course.examDate);
      const examDays = daysToExam >= 0 ? daysToExam : null;

      const score =
        wrongCount * 4 +
        dueCards.length * 3 +
        examUrgencyBonus(examDays) +
        newCount * 2.5 +
        overdueDays * 1.5;

      groups.push({
        courseId: course.id,
        courseName: course.name,
        topic,
        attentionCards,
        wrongCount,
        dueCount: dueCards.length,
        overdueDays,
        newCount,
        daysToExam: examDays,
        score,
      });
    }
  }

  return groups.sort((a, b) => b.score - a.score);
}

/**
 * Alasan transparan "Kenapa: ..." — disusun dari 1–2 faktor dominan
 * (bobot terbesar) sehingga tiap baris menjelaskan dirinya sendiri.
 */
function buildReason(group: TopicGroup): string {
  const factors: Array<{ weight: number; fact: string | null }> = [
    {
      weight: group.wrongCount * 4,
      fact:
        group.wrongCount >= 2
          ? `kamu salah ${group.wrongCount} kali pada topik ini`
          : group.wrongCount === 1
            ? "kamu pernah salah menjawab kartu topik ini"
            : null,
    },
    {
      weight: group.dueCount * 3 + group.overdueDays * 1.5,
      fact:
        group.overdueDays >= 2
          ? `kartu jatuh tempo dan belum ditinjau ${group.overdueDays} hari`
          : group.dueCount > 0
            ? `${group.dueCount} kartu jatuh tempo hari ini`
            : null,
    },
    {
      weight: group.newCount * 2.5,
      fact:
        group.newCount === 0
          ? null
          : group.newCount === 1
            ? "topik baru yang sudah waktunya diulang pertama kali"
            : `${group.newCount} kartu topik baru yang sudah waktunya diulang pertama kali`,
    },
  ];

  if (group.daysToExam !== null && group.daysToExam <= 7) {
    factors.push({
      weight: examUrgencyBonus(group.daysToExam),
      fact: `ujian ${group.courseName} tinggal ${group.daysToExam} hari lagi`,
    });
  }

  const facts = factors
    .filter((factor) => factor.fact !== null)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 2)
    .map((factor) => factor.fact as string);

  if (facts.length === 0) {
    facts.push("topik ini aktif di daftar belajarmu hari ini");
  }

  return `Kenapa: ${facts.join(" dan ")}.`;
}

/**
 * Susun kandidat rekomendasi prioritas untuk hari ini.
 * Mengembalikan hingga `limit` topik terurut skor; panel Beranda lalu
 * menampilkan 3 baris pertama yang belum ditolak.
 */
export function buildDailyRecommendations(
  courses: Course[],
  cards: Flashcard[],
  today: string,
  limit: number = RECOMMENDATION_CANDIDATE_LIMIT
): Recommendation[] {
  const groups = groupCardsByTopic(courses, cards, today);

  return groups.slice(0, Math.max(limit, RECOMMENDATION_DISPLAY_LIMIT)).map((group) => ({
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
