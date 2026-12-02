import { NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import { getSessionUser, unauthorizedResponse } from "@/lib/server/session";

/**
 * DELETE /api/courses/[id]/cards — hapus seluruh kartu (beserta riwayat
 * tinjauannya, via cascade) dari mata kuliah milik pengguna aktif.
 * Mata kuliah dan jadwal ujiannya tetap tersimpan.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser(request);
  if (!user) return unauthorizedResponse();

  const { id } = await params;

  const course = await prisma.course.findFirst({
    where: { id, userId: user.id },
    select: { id: true },
  });
  if (!course) {
    return Response.json(
      { error: "Mata kuliah tidak ditemukan." },
      { status: 404 }
    );
  }

  // ReviewLog ikut terhapus lewat onDelete: Cascade pada relasi kartu.
  const deleted = await prisma.flashcard.deleteMany({
    where: { courseId: id, userId: user.id },
  });

  return Response.json({ ok: true, deletedCards: deleted.count });
}
