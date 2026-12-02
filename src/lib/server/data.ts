import { prisma } from "@/lib/prisma";
import {
  serializeCard,
  serializeCourse,
  serializeLog,
  serializeProfile,
} from "@/lib/server/serialize";

export interface UserDataPayload {
  user: { id: string; name: string; email: string };
  profile: ReturnType<typeof serializeProfile>;
  courses: ReturnType<typeof serializeCourse>[];
  cards: ReturnType<typeof serializeCard>[];
  logs: ReturnType<typeof serializeLog>[];
}

/**
 * Muat seluruh data milik SATU userId — profil, mata kuliah, kartu, dan
 * riwayat tinjau — lalu susun sebagai payload klien. Semua query di sini
 * memakai filter userId sehingga tidak ada celah data pengguna lain
 * terbocorkan. Dipakai /api/data, /api/reset-progress, /api/seed-demo.
 */
export async function buildUserData(userId: string): Promise<UserDataPayload> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      dailyTarget: true,
      reminderActive: true,
      reminderTime: true,
    },
  });
  if (!user) throw new Error("USER_NOT_FOUND");

  const [courses, cards, logs] = await Promise.all([
    prisma.course.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.flashcard.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.reviewLog.findMany({
      where: { userId },
      orderBy: { reviewedAt: "desc" },
    }),
  ]);

  return {
    user: { id: user.id, name: user.name, email: user.email },
    profile: serializeProfile(user),
    courses: courses.map(serializeCourse),
    cards: cards.map(serializeCard),
    logs: logs.map(serializeLog),
  };
}
