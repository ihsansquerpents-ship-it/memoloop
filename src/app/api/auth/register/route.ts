import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";

/**
 * POST /api/auth/register — pendaftaran akun baru.
 * Validasi: nama tidak kosong, email unik & format wajar, kata sandi
 * minimal 8 karakter. Kata sandi di-hash bcryptjs (10 round) sebelum
 * disimpan — tidak pernah tersimpan sebagai teks polos.
 */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body permintaan harus berupa JSON." },
      { status: 400 }
    );
  }

  const { name, email, password } = (body ?? {}) as Record<string, unknown>;

  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanEmail =
    typeof email === "string" ? email.toLowerCase().trim() : "";
  const cleanPassword = typeof password === "string" ? password : "";

  if (cleanName.length < 2) {
    return NextResponse.json(
      { error: "Nama minimal 2 karakter." },
      { status: 400 }
    );
  }
  if (cleanName.length > 60) {
    return NextResponse.json(
      { error: "Nama maksimal 60 karakter." },
      { status: 400 }
    );
  }
  if (!EMAIL_RE.test(cleanEmail)) {
    return NextResponse.json(
      { error: "Format email tidak valid." },
      { status: 400 }
    );
  }
  if (cleanPassword.length < 8) {
    return NextResponse.json(
      { error: "Kata sandi minimal 8 karakter." },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
  if (existing) {
    return NextResponse.json(
      { error: "Email ini sudah terdaftar. Silakan masuk atau gunakan email lain." },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(cleanPassword, 10);
  const user = await prisma.user.create({
    data: {
      name: cleanName,
      email: cleanEmail,
      passwordHash,
      dailyTarget: 20,
      reminderActive: true,
      reminderTime: "19:30",
    },
    select: { id: true, name: true, email: true },
  });

  return NextResponse.json(user, { status: 201 });
}
