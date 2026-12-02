import { NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import { getSessionUser, unauthorizedResponse } from "@/lib/server/session";

/**
 * DELETE /api/account — hapus akun secara permanen.
 * User dihapus; seluruh Course, Flashcard, dan ReviewLog ikut lenyap
 * lewat onDelete: Cascade. Kata sandi (hash) turut terhapus bersama
 * baris User. Klien kemudian mengakhiri sesi dan kembali ke /login.
 */
export async function DELETE(request: NextRequest) {
  const user = await getSessionUser(request);
  if (!user) return unauthorizedResponse();

  await prisma.user.delete({ where: { id: user.id } });

  return Response.json({ ok: true });
}
