import { NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import { buildUserData } from "@/lib/server/data";
import { parseISODateUTC, todayJakartaISO } from "@/lib/server/serialize";
import { getSessionUser, unauthorizedResponse } from "@/lib/server/session";

/**
 * POST /api/reset-progress — reset riwayat belajar milik pengguna aktif:
 * seluruh ReviewLog dihapus dan statistik kartu dikembalikan ke awal
 * (interval 1 hari, jadwal tinjau hari ini). Materi, mata kuliah, dan
 * pengaturan profil TETAP tersimpan — kendali penuh di tangan pengguna.
 */
export async function POST(request: NextRequest) {
  const user = await getSessionUser(request);
  if (!user) return unauthorizedResponse();

  const today = todayJakartaISO();

  await prisma.$transaction([
    prisma.reviewLog.deleteMany({ where: { userId: user.id } }),
    prisma.flashcard.updateMany({
      where: { userId: user.id },
      data: {
        intervalDays: 1,
        nextReviewDate: parseISODateUTC(today),
        correctCount: 0,
        wrongCount: 0,
        needsCheck: false,
        lastResponseSeconds: null,
      },
    }),
  ]);

  const data = await buildUserData(user.id);
  return Response.json(data);
}
