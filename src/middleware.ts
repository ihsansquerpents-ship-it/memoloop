import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

import { AUTH_SECRET } from "@/lib/auth-secret";

/**
 * Middleware MemoLoop — gerbang tunggal autentikasi.
 * - Halaman aplikasi ("/", "/beranda", "/unggah", "/tinjau") hanya untuk
 *   pengguna yang sudah masuk; tamu diarahkan ke /login.
 * - Pengguna yang sudah masuk dan membuka /login atau /register diarahkan
 *   ke aplikasi ("/").
 * - Endpoint /api/* (kecuali /api/auth/*) menolak permintaan tanpa sesi
 *   dengan 401 JSON.
 * - "/beranda" / "/unggah" / "/tinjau" dipetakan ke tab aplikasi
 *   (/?tab=...) karena Beranda·Unggah·Tinjau adalah tab dalam satu shell.
 */

const AUTH_PAGES = new Set(["/login", "/register"]);

/** Alias jalur lama → tab aplikasi. */
const TAB_ALIASES: Record<string, string> = {
  "/beranda": "beranda",
  "/unggah": "unggah",
  "/tinjau": "tinjau",
};

async function readToken(req: NextRequest) {
  // Coba nama cookie non-Secure (localhost) maupun __Secure- (proxy HTTPS)
  // agar sesi tetap terbaca di kedua lingkungan preview.
  const common = { req, secret: AUTH_SECRET };
  return (
    (await getToken(common)) ??
    (await getToken({ ...common, secureCookie: true })) ??
    (await getToken({ ...common, secureCookie: false }))
  );
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const token = await readToken(req);
  const isAuthPage = AUTH_PAGES.has(pathname);
  const tabAlias = TAB_ALIASES[pathname];

  if (token) {
    if (isAuthPage) {
      return NextResponse.redirect(new URL("/", req.url));
    }
    if (tabAlias) {
      return NextResponse.redirect(
        new URL(`/?tab=${tabAlias}${search}`, req.url)
      );
    }
    return NextResponse.next();
  }

  if (isAuthPage) return NextResponse.next();
  if (pathname.startsWith("/api/auth")) return NextResponse.next();

  if (pathname.startsWith("/api")) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 }
    );
  }

  const loginUrl = new URL("/login", req.url);
  const target = tabAlias ? `/?tab=${tabAlias}${search}` : `${pathname}${search}`;
  loginUrl.searchParams.set("callbackUrl", target);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.svg|robots.txt).*)"],
};
