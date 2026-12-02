/**
 * Struktur data terpusat MemoLoop.
 * Tipe-tipe ini dipakai konsisten di semua fase pengembangan — jangan diubah
 * tanpa menyelaraskan seluruh layar dan store.
 */

/** Penilaian ingatan mahasiswa saat sesi tinjau. */
export type Rating = "Lagi" | "Sulit" | "Baik" | "Mudah";

export interface UserProfile {
  name: string;
  dailyTarget: number;
  reminderActive: boolean;
  /** Format "HH:MM", contoh "19:30". */
  reminderTime: string;
}

export interface Course {
  id: string;
  name: string;
  /** Format YYYY-MM-DD. */
  examDate: string;
}

export interface Flashcard {
  id: string;
  courseId: string;
  topic: string;
  question: string;
  answer: string;
  /** Interval pengulangan dalam hari (tangga 1 · 3 · 7 · 14, bisa kustom). */
  intervalDays: number;
  /** Format YYYY-MM-DD. */
  nextReviewDate: string;
  correctCount: number;
  wrongCount: number;
  needsCheck: boolean;
  lastResponseSeconds: number | null;
  /** ISO datetime. */
  createdAt: string;
}

export interface ReviewLog {
  id: string;
  cardId: string;
  /** ISO datetime. */
  reviewedAt: string;
  rating: Rating;
  responseSeconds: number;
  intervalBefore: number;
  intervalAfter: number;
}

/** Tab navigasi utama. */
export type TabKey = "beranda" | "unggah" | "tinjau";

export type RecommendationStatus = "pending" | "accepted" | "modified" | "rejected";

export interface RecommendationDecision {
  status: RecommendationStatus;
  cardCount: number;
}

/** Rekomendasi harian yang disusun AI 3 dari pola belajar pengguna. */
export interface Recommendation {
  /** Stabil: `${courseId}::${topic}`. */
  id: string;
  courseId: string;
  courseName: string;
  topic: string;
  cardIds: string[];
  /** Alasan singkat, diawali "Kenapa: ...". */
  reason: string;
  wrongCount: number;
  dueCount: number;
  daysToExam: number | null;
}

/**
 * Niat sesi tinjau terfilter — dibuat tombol "Terima"/"Ubah" pada rekomendasi
 * AI 3 atau tombol "Mulai tinjau hari ini" di Beranda. State layar antar-tab,
 * tidak dipersist ke localStorage.
 */
export interface SessionIntent {
  /** Kartu yang akan dimuat ke sesi, sudah terurut prioritas. */
  cardIds: string[];
  /** Label sumber sesi, mis. "Sistem Operasi · Deadlock". */
  label: string;
}
