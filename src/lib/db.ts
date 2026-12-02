// Kompatibilitas: modul lama yang mengimpor `db` tetap berfungsi —
// satu-satunya koneksi Prisma tetap lewat singleton di prisma.ts.
export { prisma as db } from "./prisma";
