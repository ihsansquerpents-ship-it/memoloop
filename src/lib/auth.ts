import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";

import { AUTH_SECRET } from "./auth-secret";

export { AUTH_SECRET };

/**
 * Konfigurasi Auth.js (NextAuth) MemoLoop.
 * - Credentials Provider: email + kata sandi (di-hash bcryptjs di database).
 * - Sesi JWT: token memuat user.id dan user.name sehingga seluruh API
 *   data bisa mengisolasi query per userId tanpa membandingkan mahasiswa
 *   antar akun.
 */
export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  secret: AUTH_SECRET,
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Email dan kata sandi",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Kata sandi", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.toLowerCase().trim();
        const password = credentials?.password ?? "";
        if (!email || !password) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, name: user.name, email: user.email };
      },
    }),
  ],
  callbacks: {
    /**
     * Callback jwt selalu memverifikasi ulang identitas ke database:
     * - Saat login: email berasal dari kredensial (parameter `user`).
     * - Request berikutnya: email berasal dari token lama.
     * user.id asli dari baris tabel User diambil ulang berdasarkan email,
     * sehingga jika akun pernah dihapus lalu didaftarkan ulang dengan email
     * yang sama, sesi tetap menunjuk akun yang benar dan seluruh Course,
     * Flashcard, serta ReviewLog miliknya tetap terhubung — tidak pernah
     * membuat akun kosong baru. Bila akun sudah tidak ada (mis. dihapus
     * permanen), id dibersihkan dari token sehingga sesi berhenti valid.
     */
    async jwt({ token, user }) {
      const email = String(user?.email ?? token.email ?? "")
        .toLowerCase()
        .trim();

      if (email) {
        const dbUser = await prisma.user.findUnique({
          where: { email },
          select: { id: true, name: true, email: true },
        });
        if (dbUser) {
          token.id = dbUser.id;
          token.name = dbUser.name;
          token.email = dbUser.email;
        } else {
          delete token.id;
        }
      } else if (user?.id) {
        token.id = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        if (typeof token.id === "string") session.user.id = token.id;
        if (typeof token.name === "string") session.user.name = token.name;
        if (typeof token.email === "string") session.user.email = token.email;
      }
      return session;
    },
  },
};
