import { NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import { parseISODateUTC, serializeCourse } from "@/lib/server/serialize";
import { getSessionUser, unauthorizedResponse } from "@/lib/server/session";

/**
 * PATCH /api/courses/[id] — ubah nama / tanggal ujian mata kuliah.
 * Query selalu memfilter userId sehingga id milik pengguna lain
 * tidak pernah bisa disentuh.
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

  const data: { name?: string; examDate?: Date | null } = {};
  if (typeof patch.name === "string") {
    const name = patch.name.trim();
    if (name.length < 2 || name.length > 80) {
      return Response.json(
        { error: "Nama mata kuliah harus 2–80 karakter." },
        { status: 400 }
      );
    }
    data.name = name;
  }
  if (typeof patch.examDate === "string") {
    if (patch.examDate === "") {
      data.examDate = null; // hapus jadwal ujian
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(patch.examDate)) {
      data.examDate = parseISODateUTC(patch.examDate);
    } else {
      return Response.json(
        { error: "Format tanggal ujian harus YYYY-MM-DD." },
        { status: 400 }
      );
    }
  }

  if (Object.keys(data).length === 0) {
    return Response.json({ error: "Tidak ada perubahan dikirim." }, { status: 400 });
  }

  try {
    const course = await prisma.course.update({
      where: { id, userId: user.id },
      data,
    });
    return Response.json({ course: serializeCourse(course) });
  } catch {
    return Response.json(
      { error: "Mata kuliah tidak ditemukan." },
      { status: 404 }
    );
  }
}
