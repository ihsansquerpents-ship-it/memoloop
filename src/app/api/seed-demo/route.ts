import { NextRequest } from "next/server";

import { buildDemoRows } from "@/lib/demo-material";
import { prisma } from "@/lib/prisma";
import { buildUserData } from "@/lib/server/data";
import {
  addServerDays,
  parseISODateUTC,
  todayJakartaISO,
} from "@/lib/server/serialize";
import { getSessionUser, unauthorizedResponse } from "@/lib/server/session";

/**
 * POST /api/seed-demo — muat materi contoh untuk latihan ke akun
 * pengguna aktif (onboarding pengguna baru). Dua mata kuliah + kartu
 * jatuh tempo + riwayat tinjau singkat, semuanya terikat userId
 * pengguna ini sehingga tidak mengganggu akun mahasiswa lain.
 */
export async function POST(request: NextRequest) {
  const user = await getSessionUser(request);
  if (!user) return unauthorizedResponse();

  const existingCount = await prisma.course.count({
    where: { userId: user.id },
  });
  if (existingCount > 0) {
    return Response.json(
      {
        error:
          "Akunmu sudah berisi materi. Muat contoh hanya tersedia saat akun masih kosong.",
      },
      { status: 409 }
    );
  }

  const today = todayJakartaISO();
  const rows = buildDemoRows(today);

  await prisma.$transaction(async (tx) => {
    // 1. Mata kuliah contoh.
    const courseIdByKey = new Map<string, string>();
    for (const course of rows.courses) {
      const created = await tx.course.create({
        data: {
          userId: user.id,
          name: course.name,
          examDate: parseISODateUTC(addServerDays(today, course.examOffsetDays)),
        },
        select: { id: true },
      });
      courseIdByKey.set(course.key, created.id);
    }

    // 2. Kartu contoh (key spesifikasi → id kartu di database).
    const cardIdByKey = new Map<string, string>();
    for (const card of rows.cards) {
      const courseId = courseIdByKey.get(card.courseKey);
      if (!courseId) continue;
      const created = await tx.flashcard.create({
        data: {
          userId: user.id,
          courseId,
          topic: card.topic,
          question: card.question,
          answer: card.answer,
          intervalDays: card.intervalDays,
          nextReviewDate: parseISODateUTC(card.nextReviewDate),
          correctCount: card.correctCount,
          wrongCount: card.wrongCount,
          needsCheck: card.needsCheck,
          lastResponseSeconds: card.lastResponseSeconds,
          createdAt: parseISODateUTC(addServerDays(today, card.createdDayOffset)),
        },
        select: { id: true },
      });
      cardIdByKey.set(card.key, created.id);
    }

    // 3. Riwayat tinjau contoh (untuk rekomendasi AI 3 & retensi).
    const logs = rows.logs
      .map((log) => {
        const cardId = cardIdByKey.get(log.cardKey);
        if (!cardId) return null;
        return {
          userId: user.id,
          cardId,
          reviewedAt: new Date(log.reviewedAt),
          rating: log.rating,
          responseSeconds: log.responseSeconds,
          intervalBefore: log.intervalBefore,
          intervalAfter: log.intervalAfter,
        };
      })
      .filter((log): log is NonNullable<typeof log> => log !== null);

    if (logs.length > 0) {
      await tx.reviewLog.createMany({ data: logs });
    }
  });

  const data = await buildUserData(user.id);
  return Response.json(data, { status: 201 });
}
