import { addDaysISO } from "@/lib/dates";
import type { Rating } from "@/lib/types";

/**
 * Materi contoh untuk onboarding pengguna baru ("Muat materi contoh untuk
 * latihan"). Dua mata kuliah dengan kartu jatuh tempo hari ini, ujian
 * yang mendekat, dan riwayat tinjau singkat supaya panel rekomendasi
 * AI 3, indikator retensi, dan sesi tinjau langsung hidup saat diuji.
 *
 * Semua tanggal relatif terhadap hari ini (zona Asia/Jakarta) sehingga
 * selalu relevan kapan pun dimuat.
 */

type HistoryEntry = readonly [
  /** Offset hari relatif ke hari ini (negatif = masa lalu). */
  dayOffset: number,
  rating: Rating,
  responseSeconds: number,
  intervalBefore: number,
  intervalAfter: number,
];

export interface DemoCourseSpec {
  key: string;
  name: string;
  examOffsetDays: number;
}

export interface DemoCardSpec {
  key: string;
  courseKey: string;
  topic: string;
  question: string;
  answer: string;
  history?: readonly HistoryEntry[];
}

export const DEMO_COURSES: readonly DemoCourseSpec[] = [
  { key: "demo-sisop", name: "Sistem Operasi", examOffsetDays: 4 },
  { key: "demo-bio", name: "Biologi Sel", examOffsetDays: 11 },
];

export const DEMO_CARDS: readonly DemoCardSpec[] = [
  // ---- Sistem Operasi · Deadlock ----
  {
    key: "demo-sisop-01",
    courseKey: "demo-sisop",
    topic: "Deadlock",
    question: "Apa itu deadlock?",
    answer:
      "Kondisi dua proses atau lebih saling menunggu sumber daya yang dipegang pihak lain sehingga tidak bisa melanjutkan eksekusi.",
    history: [
      [-6, "Baik", 28, 1, 3],
      [-5, "Lagi", 31, 3, 1],
      [-2, "Lagi", 24, 1, 1],
      [-1, "Lagi", 26, 1, 1],
    ],
  },
  {
    key: "demo-sisop-02",
    courseKey: "demo-sisop",
    topic: "Deadlock",
    question: "Sebutkan empat syarat terjadinya deadlock.",
    answer: "Mutual exclusion, hold and wait, no preemption, dan circular wait.",
    history: [
      [-4, "Baik", 25, 1, 3],
      [-3, "Lagi", 30, 3, 1],
      [-1, "Lagi", 27, 1, 1],
    ],
  },
  {
    key: "demo-sisop-03",
    courseKey: "demo-sisop",
    topic: "Deadlock",
    question: "Bagaimana strategi pencegahan deadlock mematahkan kondisi hold and wait?",
    answer: "Proses harus meminta semua sumber daya yang dibutuhkan sekaligus di awal.",
    history: [
      [-5, "Baik", 20, 1, 3],
      [-4, "Lagi", 22, 3, 1],
      [-2, "Sulit", 24, 1, 1],
    ],
  },
  {
    key: "demo-sisop-04",
    courseKey: "demo-sisop",
    topic: "Deadlock",
    question: "Apa beda pencegahan dan penghindaran deadlock?",
    answer:
      "Pencegahan mematahkan syarat deadlock secara struktural; penghindaran memantau alokasi, misalnya dengan algoritma banker.",
    history: [
      [-40, "Baik", 10, 7, 14],
      [-26, "Baik", 11, 14, 14],
      [-12, "Lagi", 25, 14, 1],
      [-5, "Baik", 12, 3, 7],
    ],
  },
  // ---- Sistem Operasi · Penjadwalan CPU ----
  {
    key: "demo-sisop-05",
    courseKey: "demo-sisop",
    topic: "Penjadwalan CPU",
    question: "Bagaimana algoritma Round Robin menjalankan proses?",
    answer:
      "Setiap proses mendapat time slice, lalu kembali ke akhir antrian jika belum selesai.",
  },
  {
    key: "demo-sisop-06",
    courseKey: "demo-sisop",
    topic: "Penjadwalan CPU",
    question: "Kapan algoritma SJF dikatakan optimal?",
    answer: "Saat burst time diketahui: SJF memberi rata-rata waktu tunggu minimum.",
    history: [
      [-9, "Baik", 13, 1, 3],
      [-2, "Sulit", 21, 3, 3],
    ],
  },
  {
    key: "demo-sisop-07",
    courseKey: "demo-sisop",
    topic: "Penjadwalan CPU",
    question: "Apa akibat time quantum yang terlalu kecil?",
    answer: "Context switch terjadi terlalu sering sehingga overhead sistem naik.",
  },
  {
    key: "demo-sisop-08",
    courseKey: "demo-sisop",
    topic: "Penjadwalan CPU",
    question: "Apa perbedaan penjadwalan preemptive dan non-preemptive?",
    answer:
      "Preemptive dapat merebut CPU dari proses yang berjalan; non-preemptive menunggu proses melepas CPU sendiri.",
    history: [[-2, "Sulit", 17, 3, 3]],
  },
  // ---- Biologi Sel · Mitokondria & Respirasi Sel ----
  {
    key: "demo-bio-01",
    courseKey: "demo-bio",
    topic: "Mitokondria & Respirasi Sel",
    question: "Apa fungsi utama mitokondria?",
    answer: "Menghasilkan ATP melalui respirasi seluler.",
    history: [[-1, "Lagi", 12, 1, 1]],
  },
  {
    key: "demo-bio-02",
    courseKey: "demo-bio",
    topic: "Mitokondria & Respirasi Sel",
    question: "Di bagian mana siklus Krebs berlangsung dalam mitokondria?",
    answer: "Di matriks mitokondria.",
    history: [
      [-3, "Baik", 15, 1, 3],
      [-1, "Lagi", 20, 3, 1],
    ],
  },
  {
    key: "demo-bio-03",
    courseKey: "demo-bio",
    topic: "Mitokondria & Respirasi Sel",
    question: "Apa peran oksigen dalam rantai transpor elektron?",
    answer: "Oksigen menjadi akseptor elektron terakhir lalu membentuk air.",
    history: [[0, "Baik", 8, 1, 3]],
  },
  {
    key: "demo-bio-04",
    courseKey: "demo-bio",
    topic: "Mitokondria & Respirasi Sel",
    question: "Berapa ATP bersih yang dihasilkan glikolisis?",
    answer: "2 ATP bersih: 4 dihasilkan, 2 dipakai di tahap awal.",
  },
  // ---- Biologi Sel · Sintesis Protein ----
  {
    key: "demo-bio-05",
    courseKey: "demo-bio",
    topic: "Sintesis Protein",
    question: "Sebutkan tahapan sintesis protein secara berurutan.",
    answer:
      "Transkripsi (DNA menjadi mRNA) lalu translasi (mRNA menjadi rantai polipeptida).",
    history: [
      [-42, "Baik", 15, 7, 14],
      [-28, "Baik", 12, 14, 14],
      [-7, "Baik", 11, 14, 14],
    ],
  },
  {
    key: "demo-bio-06",
    courseKey: "demo-bio",
    topic: "Sintesis Protein",
    question: "Apa peran tRNA saat translasi?",
    answer: "Membawa asam amino yang cocok dengan kodon di mRNA.",
    history: [
      [-35, "Baik", 14, 7, 14],
      [-21, "Mudah", 9, 14, 14],
      [0, "Baik", 8, 14, 14],
    ],
  },
  {
    key: "demo-bio-07",
    courseKey: "demo-bio",
    topic: "Sintesis Protein",
    question: "Kodon apa yang menandai awal translasi?",
    answer: "AUG, yang mengodekan asam amino metionin.",
    history: [
      [-5, "Baik", 16, 1, 3],
      [0, "Sulit", 18, 3, 3],
    ],
  },
];

export interface DemoCardRow {
  /** Key spesifikasi (demo-xxx) — dipakai untuk memetakan log ke kartu. */
  key: string;
  courseKey: string;
  topic: string;
  question: string;
  answer: string;
  intervalDays: number;
  nextReviewDate: string;
  correctCount: number;
  wrongCount: number;
  needsCheck: boolean;
  lastResponseSeconds: number | null;
  /** Offset hari createdAt relatif hari ini. */
  createdDayOffset: number;
}

export interface DemoLogRow {
  cardKey: string;
  /** ISO datetime penuh. */
  reviewedAt: string;
  rating: Rating;
  responseSeconds: number;
  intervalBefore: number;
  intervalAfter: number;
}

/** Bangun baris kartu & log contoh relatif terhadap `today` (YYYY-MM-DD). */
export function buildDemoRows(
  today: string
): { courses: DemoCourseSpec[]; cards: DemoCardRow[]; logs: DemoLogRow[] } {
  const cards: DemoCardRow[] = DEMO_CARDS.map((spec) => {
    const last = spec.history?.[spec.history.length - 1];
    const first = spec.history?.[0];
    const intervalDays = last ? last[4] : 1;
    return {
      key: spec.key,
      courseKey: spec.courseKey,
      topic: spec.topic,
      question: spec.question,
      answer: spec.answer,
      intervalDays,
      nextReviewDate: last
        ? addDaysISO(today, last[0] + intervalDays)
        : today,
      correctCount:
        spec.history?.filter((e) => e[1] === "Baik" || e[1] === "Mudah")
          .length ?? 0,
      wrongCount:
        spec.history?.filter((e) => e[1] === "Lagi").length ?? 0,
      needsCheck: last ? last[1] === "Lagi" : false,
      lastResponseSeconds: last ? last[2] : null,
      createdDayOffset: (first ? first[0] : 0) - 7,
    };
  });

  const logs: DemoLogRow[] = [];
  for (const spec of DEMO_CARDS) {
    if (!spec.history) continue;
    spec.history.forEach((entry, index) => {
      const [dayOffset, rating, responseSeconds, before, after] = entry;
      // Jam 9–15 UTC dipilih agar tanggal lokal Asia/Jakarta (+7) tetap
      // berada di hari yang sama saat klien membaca reviewedAt.
      const hour = 9 + (index % 6);
      const minute = (index * 17 + 8) % 60;
      const date = addDaysISO(today, dayOffset);
      const [y, m, d] = date.split("-").map(Number);
      const reviewedAt = new Date(
        Date.UTC(y, m - 1, d, hour, minute, 0, 0)
      ).toISOString();
      logs.push({
        cardKey: spec.key,
        reviewedAt,
        rating,
        responseSeconds,
        intervalBefore: before,
        intervalAfter: after,
      });
    });
  }

  return { courses: [...DEMO_COURSES], cards, logs };
}
