import { NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import {
  parseISODateUTC,
  serializeCourse,
} from "@/lib/server/serialize";
import { getSessionUser, unauthorizedResponse } from "@/lib/server/session";

/**
 * POST /api/courses — tambah mata kuliah milik pengguna aktif.
 * Bila nama sama (case-insensitive) sudah ada, mata kuliah lama
 * dikembalikan — examDate diperbarui bila dikirim dan berbeda.
 * Semantik ini mengikuti addCourse() versi lokal fase sebelumnya.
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
  const { name, examDate } = (body ?? {}) as Record<string, unknown>;

  const cleanName = typeof name === "string" ? name.trim() : "";
  if (cleanName.length < 2 || cleanName.length > 80) {
    return Response.json(
      { error: "Nama mata kuliah harus 2–80 karakter." },
      { status: 400 }
    );
  }
  const cleanExamDate =
    typeof examDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(examDate)
      ? examDate
      : "";

  const existing = await prisma.course.findFirst({
    where: { userId: user.id, name: { equals: cleanName } },
  });

  if (existing) {
    if (cleanExamDate && cleanExamDate !== existing.examDate?.toISOString().slice(0, 10)) {
      const updated = await prisma.course.update({
        where: { id: existing.id },
        data: { examDate: parseISODateUTC(cleanExamDate) },
      });
      return Response.json({ course: serializeCourse(updated), created: false });
    }
    return Response.json({ course: serializeCourse(existing), created: false });
  }

  const course = await prisma.course.create({
    data: {
      userId: user.id,
      name: cleanName,
      examDate: cleanExamDate ? parseISODateUTC(cleanExamDate) : null,
    },
  });

  return Response.json({ course: serializeCourse(course), created: true }, {
    status: 201,
  });
}
