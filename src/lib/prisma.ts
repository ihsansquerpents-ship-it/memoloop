import { PrismaClient } from "@prisma/client";

/**
 * Singleton Prisma Client untuk MemoLoop.
 * Di dev, instance disimpan di globalThis supaya hot-reload tidak membuka
 * koneksi database baru setiap kali modul dimuat ulang.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "production" ? ["error"] : ["error", "warn"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
