import { NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import {
  parseISODateUTC,
  serializeCard,
  todayJakartaISO,
} from "@/lib/server/serialize";
import { getSessionUser, unauthorizedResponse } from "@/lib/server/session";

/**
 * PATCH /api/cards/[id] — kendali pengguna atas kartu: edit teks/topik,
 * tandai perlu dicek, ubah interval manual, atau reset jadwal.
 * DELETE /api/cards/[id] — hapus kartu beserta riwayatnya.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser(request);
  if (!user) return unauthorizedResponse();

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body harus JSON." }, { status: 400 });
  }
  const patch = (body ?? {}) as Record<string, unknown>;

  const data: {
    question?: string;
    answer?: string;
    topic?: string;
    needsCheck?: boolean;
    intervalDays?: number;
    nextReviewDate?: Date;
    correctCount?: number;
    wrongCount?: number;
    lastResponseSeconds?: number | null;
  } = {};

  if (typeof patch.question === "string") {
    const question = patch.question.trim();
    if (!question) {
      return Response.json(
        { error: "Pertanyaan tidak boleh kosong." },
        { status: 400 }
      );
    }
    data.question = question.slice(0, 400);
  }
  if (typeof patch.answer === "string") {
    const answer = patch.answer.trim();
    if (!answer) {
      return Response.json(
        { error: "Jawaban tidak boleh kosong." },
        { status: 400 }
      );
    }
    data.answer = answer.slice(0, 600);
  }
  if (typeof patch.topic === "string") {
    const topic = patch.topic.trim();
    if (!topic) {
      return Response.json({ error: "Topik tidak boleh kosong." }, { status: 400 });
    }
    data.topic = topic.slice(0, 120);
  }
  if (patch.needsCheck !== undefined) {
    data.needsCheck = patch.needsCheck === true;
  }
  if (patch.intervalDays !== undefined) {
    const days = Number(patch.intervalDays);
    if (!Number.isInteger(days) || days < 1 || days > 120) {
      return Response.json(
        { error: "Interval harus bilangan bulat 1–120 hari." },
        { status: 400 }
      );
    }
    data.intervalDays = days;
  }
  if (typeof patch.nextReviewDate === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(patch.nextReviewDate)) {
      data.nextReviewDate = parseISODateUTC(patch.nextReviewDate);
    } else if (patch.nextReviewDate === "today") {
      data.nextReviewDate = parseISODateUTC(todayJakartaISO());
    } else {
      return Response.json(
        { error: "nextReviewDate harus YYYY-MM-DD atau \"today\"." },
        { status: 400 }
      );
    }
  }
  if (patch.correctCount !== undefined) {
    const value = Number(patch.correctCount);
    if (!Number.isInteger(value) || value < 0) {
      return Response.json({ error: "correctCount tidak valid." }, { status: 400 });
    }
    data.correctCount = value;
  }
  if (patch.wrongCount !== undefined) {
    const value = Number(patch.wrongCount);
    if (!Number.isInteger(value) || value < 0) {
      return Response.json({ error: "wrongCount tidak valid." }, { status: 400 });
    }
    data.wrongCount = value;
  }
  if (patch.lastResponseSeconds !== undefined) {
    if (patch.lastResponseSeconds === null) {
      data.lastResponseSeconds = null;
    } else {
      const value = Number(patch.lastResponseSeconds);
      if (!Number.isInteger(value) || value < 0 || value > 3600) {
        return Response.json(
          { error: "lastResponseSeconds tidak valid." },
          { status: 400 }
        );
      }
      data.lastResponseSeconds = value;
    }
  }

  if (Object.keys(data).length === 0) {
    return Response.json({ error: "Tidak ada perubahan dikirim." }, { status: 400 });
  }

  try {
    const card = await prisma.flashcard.update({
      where: { id, userId: user.id },
      data,
    });
    return Response.json({ card: serializeCard(card) });
  } catch {
    return Response.json({ error: "Kartu tidak ditemukan." }, { status: 404 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser(request);
  if (!user) return unauthorizedResponse();

  const { id } = await params;

  try {
    // ReviewLog kartu ini ikut terhapus lewat onDelete: Cascade.
    await prisma.flashcard.delete({ where: { id, userId: user.id } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Kartu tidak ditemukan." }, { status: 404 });
  }
}
