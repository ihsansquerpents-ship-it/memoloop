import { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

import { AUTH_SECRET } from "@/lib/auth-secret";
import { prisma } from "@/lib/prisma";

/**
 * Helper sesi untuk seluruh API route data.
 * Membaca JWT NextAuth dari cookie. Di balik proxy HTTPS NextAuth dapat
 * memakai cookie `__Secure-next-auth.session-token`, sedangkan di
 * localhost memakai nama biasa — keduanya dicoba agar sesi tetap terbaca
 * di kedua lingkungan.
 */
async function readToken(req: NextRequest) {
  const common = { req, secret: AUTH_SECRET };
  return (
    (await getToken(common)) ??
    (await getToken({ ...common, secureCookie: true })) ??
    (await getToken({ ...common, secureCookie: false }))
  );
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  dailyTarget: number;
  reminderActive: boolean;
  reminderTime: string;
}

/**
 * Ambil pengguna aktif dari sesi + database. Mengembalikan null bila
 * token tidak ada atau akun sudah dihapus. Query data mana pun TIDAK
 * boleh dijalankan tanpa lewat helper ini — inilah pintu isolasi
 * per-pengguna di MemoLoop.
 */
export async function getSessionUser(
  req: NextRequest
): Promise<SessionUser | null> {
  const token = await readToken(req);
  const id = typeof token?.id === "string" ? token.id : null;
  if (!id) return null;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      dailyTarget: true,
      reminderActive: true,
      reminderTime: true,
    },
  });
  return user;
}

/** Balasan 401 standar untuk permintaan tanpa sesi valid. */
export function unauthorizedResponse() {
  return Response.json(
    { error: "Sesi tidak valid. Silakan masuk kembali." },
    { status: 401 }
  );
}
