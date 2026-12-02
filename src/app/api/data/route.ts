import { NextRequest } from "next/server";

import { buildUserData } from "@/lib/server/data";
import { getSessionUser, unauthorizedResponse } from "@/lib/server/session";

/**
 * GET /api/data — seluruh data akun pengguna aktif (profil, mata kuliah,
 * kartu, riwayat tinjau). Hanya data milik userId sesi yang dikirim.
 */
export async function GET(request: NextRequest) {
  const user = await getSessionUser(request);
  if (!user) return unauthorizedResponse();

  const data = await buildUserData(user.id);
  return Response.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
