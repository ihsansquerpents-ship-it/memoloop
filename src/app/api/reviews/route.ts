import { NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import { daysBetweenISO } from "@/lib/dates";
import { computeNextInterval } from "@/lib/spaced-repetition";
import {
  addServerDays,
  parseISODateUTC,
  serializeCard,
  serializeLog,
  todayJakartaISO,
} from "@/lib/server/serialize";
import { getSessionUser, unauthorizedResponse } from "@/lib/server/session";
import type { Rating } from "@/lib/types";

const RATINGS: readonly Rating[] = ["Lagi", "Sulit", "Baik", "Mudah"];

/**
 * POST /api/reviews — catat satu penilaian sesi tinjau (AI 2 · Refine
 * processes). Interval berikutnya dihitung ulang DI SERVER dengan tangga
 * 1 → 3 → 7 → 14 hari + penyesuaian jarak ujian; interval manual dari
 * pengguna diutamakan untuk penilaian selain "Lagi" (transparan di log).
 * Hanya kartu milik userId sesi yang bisa dinilai.
 */
export async function POST(request: NextRequest) {
  const user = await getSessionUser(request);
  if (!user) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body harus JSON." }, { status: 400 });
  }
  const { cardId, rating, responseSeconds, manualIntervalDays } =
    (body ?? {}) as Record<string, unknown>;

  if (typeof cardId !== "string" || !cardId) {
    return Response.json({ error: "cardId wajib diisi." }, { status: 400 });
  }
  if (!RATINGS.includes(rating as Rating)) {
    return Response.json(
      { error: "Rating harus Lagi, Sulit, Baik, atau Mudah." },
      { status: 400 }
    );
  }
  const seconds = Number(responseSeconds);
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 3600) {
    return Response.json(
      { error: "responseSeconds tidak valid (1–3600)." },
      { status: 400 }
    );
  }
  let manual: number | undefined;
  if (manualIntervalDays !== undefined && manualIntervalDays !== null) {
    const value = Number(manualIntervalDays);
    if (!Number.isInteger(value) || value < 1 || value > 120) {
      return Response.json(
        { error: "Interval manual harus bilangan bulat 1–120 hari." },
        { status: 400 }
      );
    }
    manual = value;
  }

  const card = await prisma.flashcard.findFirst({
    where: { id: cardId, userId: user.id },
    include: { course: { select: { examDate: true } } },
  });
  if (!card) {
    return Response.json({ error: "Kartu tidak ditemukan." }, { status: 404 });
  }

  const today = todayJakartaISO();
  const daysToExam = card.course.examDate
    ? daysBetweenISO(today, card.course.examDate.toISOString().slice(0, 10))
    : null;

  const suggested = computeNextInterval(
    card.intervalDays,
    rating as Rating,
    daysToExam
  );
  // Interval manual hanya berlaku untuk penilaian selain "Lagi" —
  // "Lagi" selalu mereset ke 1 hari sesuai aturan tangga interval.
  const intervalAfter =
    rating !== "Lagi" && manual !== undefined && manual > 0 ? manual : suggested;
  const isCorrect = rating === "Baik" || rating === "Mudah";

  const [updatedCard, log] = await prisma.$transaction(async (tx) => {
    const updatedCard = await tx.flashcard.update({
      where: { id: card.id },
      data: {
        intervalDays: intervalAfter,
        nextReviewDate: parseISODateUTC(addServerDays(today, intervalAfter)),
        correctCount: isCorrect ? card.correctCount + 1 : card.correctCount,
        wrongCount: rating === "Lagi" ? card.wrongCount + 1 : card.wrongCount,
        needsCheck: rating === "Lagi" ? true : card.needsCheck,
        lastResponseSeconds: seconds,
      },
    });
    const log = await tx.reviewLog.create({
      data: {
        userId: user.id,
        cardId: card.id,
        rating,
        responseSeconds: seconds,
        intervalBefore: card.intervalDays,
        intervalAfter,
      },
    });
    return [updatedCard, log];
  });

  return Response.json(
    { card: serializeCard(updatedCard), log: serializeLog(log) },
    { status: 201 }
  );
}
