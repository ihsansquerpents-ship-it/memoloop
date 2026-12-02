import { NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import {
  parseISODateUTC,
  serializeCard,
  todayJakartaISO,
} from "@/lib/server/serialize";
import { getSessionUser, unauthorizedResponse } from "@/lib/server/session";

/**
 * POST /api/cards — simpan kartu terkonfirmasi hasil unggahan (AI 1).
 * Kartu dibuat dengan interval awal 1 hari dan jadwal tinjau pertama
 * hari ini (zona Jakarta), terikat pada courseId + userId pemilik.
 */
interface IncomingCard {
  question: string;
  answer: string;
  needsCheck: boolean;
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser(request);
  if (!user) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body harus JSON." }, { status: 400 });
  }
  const { courseId, topic, cards } = (body ?? {}) as Record<string, unknown>;

  if (typeof courseId !== "string" || !courseId) {
    return Response.json({ error: "courseId wajib diisi." }, { status: 400 });
  }
  const cleanTopic =
    typeof topic === "string" && topic.trim() ? topic.trim() : "Materi baru";
  if (cleanTopic.length > 120) {
    return Response.json({ error: "Topik maksimal 120 karakter." }, { status: 400 });
  }

  const course = await prisma.course.findFirst({
    where: { id: courseId, userId: user.id },
    select: { id: true },
  });
  if (!course) {
    return Response.json(
      { error: "Mata kuliah tidak ditemukan." },
      { status: 404 }
    );
  }

  if (!Array.isArray(cards) || cards.length === 0) {
    return Response.json(
      { error: "Minimal satu kartu harus dikirim." },
      { status: 400 }
    );
  }
  if (cards.length > 100) {
    return Response.json(
      { error: "Maksimal 100 kartu sekali simpan." },
      { status: 400 }
    );
  }

  const incoming: IncomingCard[] = [];
  for (const item of cards) {
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    const question =
      typeof record.question === "string" ? record.question.trim() : "";
    const answer =
      typeof record.answer === "string" ? record.answer.trim() : "";
    if (!question || !answer) continue;
    incoming.push({
      question: question.slice(0, 400),
      answer: answer.slice(0, 600),
      needsCheck: record.needsCheck === true,
    });
  }
  if (incoming.length === 0) {
    return Response.json(
      { error: "Kartu tidak valid: pertanyaan dan jawaban wajib terisi." },
      { status: 400 }
    );
  }

  const today = todayJakartaISO();
  const created = await prisma.flashcard.createManyAndReturn({
    data: incoming.map((card) => ({
      userId: user.id,
      courseId,
      topic: cleanTopic,
      question: card.question,
      answer: card.answer,
      intervalDays: 1,
      nextReviewDate: parseISODateUTC(today),
      correctCount: 0,
      wrongCount: 0,
      needsCheck: card.needsCheck,
      lastResponseSeconds: null,
    })),
  });

  return Response.json(
    { cards: created.map(serializeCard) },
    { status: 201 }
  );
}
