import { NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import { serializeProfile } from "@/lib/server/serialize";
import { getSessionUser, unauthorizedResponse } from "@/lib/server/session";

/**
 * PATCH /api/profile — perbarui profil belajar (nama, target harian,
 * pengingat). Hanya baris User milik userId sesi yang disentuh.
 */
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function PATCH(request: NextRequest) {
  const user = await getSessionUser(request);
  if (!user) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body harus JSON." }, { status: 400 });
  }
  const patch = (body ?? {}) as Record<string, unknown>;

  const data: {
    name?: string;
    dailyTarget?: number;
    reminderActive?: boolean;
    reminderTime?: string;
  } = {};

  if (typeof patch.name === "string") {
    const name = patch.name.trim();
    if (name.length < 2 || name.length > 60) {
      return Response.json(
        { error: "Nama harus 2–60 karakter." },
        { status: 400 }
      );
    }
    data.name = name;
  }
  if (patch.dailyTarget !== undefined) {
    const target = Number(patch.dailyTarget);
    if (!Number.isInteger(target) || target < 1 || target > 200) {
      return Response.json(
        { error: "Target harian harus bilangan bulat 1–200." },
        { status: 400 }
      );
    }
    data.dailyTarget = target;
  }
  if (patch.reminderActive !== undefined) {
    data.reminderActive = patch.reminderActive === true;
  }
  if (typeof patch.reminderTime === "string") {
    if (!TIME_RE.test(patch.reminderTime)) {
      return Response.json(
        { error: "Format jam pengingat harus HH:MM." },
        { status: 400 }
      );
    }
    data.reminderTime = patch.reminderTime;
  }

  if (Object.keys(data).length === 0) {
    return Response.json({ error: "Tidak ada perubahan dikirim." }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data,
    select: {
      name: true,
      dailyTarget: true,
      reminderActive: true,
      reminderTime: true,
    },
  });

  return Response.json({ profile: serializeProfile(updated) });
}
