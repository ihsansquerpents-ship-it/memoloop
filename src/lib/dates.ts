/** Utilitas tanggal untuk format lokal Indonesia (zona Asia/Jakarta via preferensi sistem). */

/** Konversi Date ke string YYYY-MM-DD memakai tanggal lokal. */
export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Tanggal hari ini (lokal) dalam format YYYY-MM-DD. */
export function todayISO(): string {
  return toISODate(new Date());
}

/** Tambah (atau kurangi) sejumlah hari dari tanggal YYYY-MM-DD. */
export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return toISODate(new Date(y, m - 1, d + days));
}

/** Selisih hari dari `from` ke `to` (positif bila `to` setelah `from`). */
export function daysBetweenISO(from: string, to: string): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((b - a) / 86_400_000);
}

/** "Senin, 4 November 2025". Aman untuk tanggal kosong/invalid. */
export function formatIndoFullDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

/** "4 Nov 2025". Aman untuk tanggal kosong/invalid. */
export function formatIndoShortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** "19:30" -> "19.30" (format Indonesia). */
export function formatReminderTime(time: string): string {
  return time.replace(":", ".");
}

/** Bagian tanggal lokal (YYYY-MM-DD) dari sebuah ISO datetime. */
export function dateOfISODateTime(isoDateTime: string): string {
  return toISODate(new Date(isoDateTime));
}

/** Bangun ISO datetime dari tanggal YYYY-MM-DD dan jam lokal. */
export function isoDateTimeAt(iso: string, hour: number, minute: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, hour, minute, 0, 0).toISOString();
}
