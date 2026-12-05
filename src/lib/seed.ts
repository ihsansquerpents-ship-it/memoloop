import { addDaysISO, isoDateTimeAt, todayISO } from "./dates";
import type { Course, Flashcard, Rating, ReviewLog, UserProfile } from "./types";

/**
 * Data awal contoh supaya MemoLoop langsung bisa diuji tanpa layar kosong.
 * Semua tanggal dihitung relatif terhadap hari ini saat seed pertama kali
 * dibuat, sehingga selalu ada kartu jatuh tempo dan ujian yang mendekat.
 */

type HistoryEntry = readonly [
  /** Offset hari relatif ke hari ini (negatif = masa lalu, 0 = hari ini). */
  dayOffset: number,
  rating: Rating,
  responseSeconds: number,
  intervalBefore: number,
  intervalAfter: number
];

interface SeedCardSpec {
  id: string;
  courseId: string;
  topic: string;
  question: string;
  answer: string;
  history?: readonly HistoryEntry[];
}

interface SeedInput {
  profile: UserProfile;
  courses: readonly Course[];
  cards: readonly SeedCardSpec[];
}

function buildCard(spec: SeedCardSpec, today: string): Flashcard {
  const last = spec.history?.[spec.history.length - 1];
  const first = spec.history?.[0];

  const intervalDays = last ? last[4] : 1;
  const nextReviewDate = last ? addDaysISO(today, last[0] + intervalDays) : today;
  const correctCount =
    spec.history?.filter((entry) => entry[1] === "Baik" || entry[1] === "Mudah").length ?? 0;
  const wrongCount = spec.history?.filter((entry) => entry[1] === "Lagi").length ?? 0;

  return {
    id: spec.id,
    courseId: spec.courseId,
    topic: spec.topic,
    question: spec.question,
    answer: spec.answer,
    intervalDays,
    nextReviewDate,
    correctCount,
    wrongCount,
    needsCheck: last ? last[1] === "Lagi" : false,
    lastResponseSeconds: last ? last[2] : null,
    createdAt: isoDateTimeAt(
      addDaysISO(today, (first ? first[0] : 0) - 7),
      16,
      45
    ),
  };
}

function buildLogs(specs: readonly SeedCardSpec[], today: string): ReviewLog[] {
  const logs: ReviewLog[] = [];
  let counter = 0;

  for (const spec of specs) {
    if (!spec.history) continue;
    for (const [index, entry] of spec.history.entries()) {
      const [dayOffset, rating, responseSeconds, intervalBefore, intervalAfter] = entry;
      counter += 1;
      logs.push({
        id: `seed-log-${String(counter).padStart(3, "0")}`,
        cardId: spec.id,
        reviewedAt: isoDateTimeAt(
          addDaysISO(today, dayOffset),
          19,
          (index * 17 + 8) % 60
        ),
        rating,
        responseSeconds,
        intervalBefore,
        intervalAfter,
      });
    }
  }

  return logs.sort((a, b) => b.reviewedAt.localeCompare(a.reviewedAt));
}

const SEED: SeedInput = {
  profile: {
    name: "Bima",
    dailyTarget: 20,
    reminderActive: true,
    reminderTime: "19:30",
  },
  courses: [
    { id: "course-bio", name: "Biologi Sel", examDate: "" },
    { id: "course-aljabar", name: "Aljabar Linear", examDate: "" },
    { id: "course-sisop", name: "Sistem Operasi", examDate: "" },
  ],
  cards: [
    // ---- Biologi Sel · Mitokondria & Respirasi Sel ----
    {
      id: "seed-bio-01",
      courseId: "course-bio",
      topic: "Mitokondria & Respirasi Sel",
      question: "Apa fungsi utama mitokondria?",
      answer: "Menghasilkan ATP melalui respirasi seluler.",
      history: [[-1, "Lagi", 12, 1, 1]],
    },
    {
      id: "seed-bio-02",
      courseId: "course-bio",
      topic: "Mitokondria & Respirasi Sel",
      question: "Di bagian mana siklus Krebs berlangsung dalam mitokondria?",
      answer: "Di matriks mitokondria.",
      history: [
        [-3, "Baik", 15, 1, 3],
        [-1, "Lagi", 20, 3, 1],
      ],
    },
    {
      id: "seed-bio-03",
      courseId: "course-bio",
      topic: "Mitokondria & Respirasi Sel",
      question: "Apa peran oksigen dalam rantai transpor elektron?",
      answer: "Oksigen menjadi akseptor elektron terakhir lalu membentuk air.",
      history: [[0, "Baik", 8, 1, 3]],
    },
    {
      id: "seed-bio-04",
      courseId: "course-bio",
      topic: "Mitokondria & Respirasi Sel",
      question: "Berapa ATP bersih yang dihasilkan glikolisis?",
      answer: "2 ATP bersih: 4 dihasilkan, 2 dipakai di tahap awal.",
    },
    // ---- Biologi Sel · Struktur Sel ----
    {
      id: "seed-bio-05",
      courseId: "course-bio",
      topic: "Struktur Sel",
      question: "Organel mana yang menjadi tempat sintesis protein?",
      answer: "Ribosom.",
      history: [
        [-30, "Baik", 12, 1, 3],
        [-23, "Baik", 10, 3, 7],
        [-3, "Sulit", 11, 7, 7],
      ],
    },
    {
      id: "seed-bio-06",
      courseId: "course-bio",
      topic: "Struktur Sel",
      question: "Apa fungsi utama lisosom?",
      answer: "Mencerna materi di dalam sel menggunakan enzim hidrolitik.",
      history: [
        [-14, "Baik", 13, 1, 3],
        [-7, "Baik", 11, 3, 7],
      ],
    },
    {
      id: "seed-bio-07",
      courseId: "course-bio",
      topic: "Struktur Sel",
      question: "Apa perbedaan sel prokariot dan eukariot?",
      answer: "Prokariot tidak memiliki inti bermembran; eukariot memiliki inti sejati.",
    },
    // ---- Biologi Sel · Sintesis Protein ----
    {
      id: "seed-bio-08",
      courseId: "course-bio",
      topic: "Sintesis Protein",
      question: "Sebutkan tahapan sintesis protein secara berurutan.",
      answer: "Transkripsi (DNA menjadi mRNA) lalu translasi (mRNA menjadi rantai polipeptida).",
      history: [
        [-42, "Baik", 15, 7, 14],
        [-28, "Baik", 12, 14, 14],
        [-7, "Baik", 11, 14, 14],
      ],
    },
    {
      id: "seed-bio-09",
      courseId: "course-bio",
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
      id: "seed-bio-10",
      courseId: "course-bio",
      topic: "Sintesis Protein",
      question: "Kodon apa yang menandai awal translasi?",
      answer: "AUG, yang mengodekan asam amino metionin.",
      history: [
        [-5, "Baik", 16, 1, 3],
        [0, "Sulit", 18, 3, 3],
      ],
    },
    // ---- Aljabar Linear · Determinan Matriks ----
    {
      id: "seed-aljabar-01",
      courseId: "course-aljabar",
      topic: "Determinan Matriks",
      question: "Bagaimana menghitung determinan matriks 2x2?",
      answer: "ad - bc untuk matriks dengan baris [a b] dan [c d].",
      history: [
        [-2, "Lagi", 22, 1, 1],
        [-1, "Lagi", 19, 1, 1],
      ],
    },
    {
      id: "seed-aljabar-02",
      courseId: "course-aljabar",
      topic: "Determinan Matriks",
      question: "Apa pengaruh menukar dua baris terhadap determinan?",
      answer: "Nilai determinannya berubah tanda.",
      history: [
        [-4, "Baik", 14, 1, 3],
        [-1, "Lagi", 17, 3, 1],
      ],
    },
    {
      id: "seed-aljabar-03",
      courseId: "course-aljabar",
      topic: "Determinan Matriks",
      question: "Kapan determinan sebuah matriks bernilai nol?",
      answer: "Saat baris atau kolomnya bergantung linear (matriks singular).",
      history: [[0, "Baik", 7, 1, 3]],
    },
    // ---- Aljabar Linear · Sistem Persamaan Linear ----
    {
      id: "seed-aljabar-04",
      courseId: "course-aljabar",
      topic: "Sistem Persamaan Linear",
      question: "Apa itu bentuk eselon baris?",
      answer:
        "Bentuk matriks di mana leading entry setiap baris berada lebih ke kanan daripada baris di atasnya.",
    },
    {
      id: "seed-aljabar-05",
      courseId: "course-aljabar",
      topic: "Sistem Persamaan Linear",
      question: "Kapan sistem persamaan linear punya tak hingga banyak solusi?",
      answer: "Saat eliminasi menghasilkan baris nol sehingga ada variabel bebas.",
      history: [[-2, "Sulit", 16, 3, 3]],
    },
    {
      id: "seed-aljabar-06",
      courseId: "course-aljabar",
      topic: "Sistem Persamaan Linear",
      question: "Metode eliminasi apa yang mengubah matriks hingga eselon tereduksi?",
      answer: "Eliminasi Gauss-Jordan.",
      history: [
        [-38, "Baik", 11, 7, 14],
        [-24, "Baik", 10, 14, 14],
        [0, "Mudah", 8, 14, 14],
      ],
    },
    // ---- Aljabar Linear · Ruang Vektor ----
    {
      id: "seed-aljabar-07",
      courseId: "course-aljabar",
      topic: "Ruang Vektor",
      question: "Kapan himpunan vektor disebut ruang vektor?",
      answer:
        "Jika tertutup terhadap penjumlahan vektor dan perkalian skalar, serta memenuhi aksioma ruang vektor.",
    },
    {
      id: "seed-aljabar-08",
      courseId: "course-aljabar",
      topic: "Ruang Vektor",
      question: "Apa definisi basis pada ruang vektor?",
      answer: "Himpunan vektor bebas linear yang merentang seluruh ruang.",
      history: [[-2, "Baik", 14, 1, 3]],
    },
    // ---- Sistem Operasi · Deadlock ----
    {
      id: "seed-sisop-01",
      courseId: "course-sisop",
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
      id: "seed-sisop-02",
      courseId: "course-sisop",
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
      id: "seed-sisop-03",
      courseId: "course-sisop",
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
      id: "seed-sisop-04",
      courseId: "course-sisop",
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
      id: "seed-sisop-05",
      courseId: "course-sisop",
      topic: "Penjadwalan CPU",
      question: "Bagaimana algoritma Round Robin menjalankan proses?",
      answer:
        "Setiap proses mendapat time slice, lalu kembali ke akhir antrian jika belum selesai.",
    },
    {
      id: "seed-sisop-06",
      courseId: "course-sisop",
      topic: "Penjadwalan CPU",
      question: "Kapan algoritma SJF dikatakan optimal?",
      answer:
        "Saat burst time diketahui: SJF memberi rata-rata waktu tunggu minimum.",
      history: [
        [-9, "Baik", 13, 1, 3],
        [-2, "Sulit", 21, 3, 3],
      ],
    },
    {
      id: "seed-sisop-07",
      courseId: "course-sisop",
      topic: "Penjadwalan CPU",
      question: "Apa akibat time quantum yang terlalu kecil?",
      answer: "Context switch terjadi terlalu sering sehingga overhead sistem naik.",
    },
    {
      id: "seed-sisop-08",
      courseId: "course-sisop",
      topic: "Penjadwalan CPU",
      question: "Apa perbedaan penjadwalan preemptive dan non-preemptive?",
      answer:
        "Preemptive dapat merebut CPU dari proses yang berjalan; non-preemptive menunggu proses melepas CPU sendiri.",
      history: [[-2, "Sulit", 17, 3, 3]],
    },
    // ---- Sistem Operasi · Manajemen Memori ----
    {
      id: "seed-sisop-09",
      courseId: "course-sisop",
      topic: "Manajemen Memori",
      question: "Apa fungsi tabel halaman (page table)?",
      answer: "Memetakan nomor halaman virtual ke frame memori fisik.",
      history: [[0, "Baik", 12, 3, 7]],
    },
    {
      id: "seed-sisop-10",
      courseId: "course-sisop",
      topic: "Manajemen Memori",
      question: "Apa itu thrashing?",
      answer: "Kondisi sistem lebih sibuk melakukan paging daripada mengeksekusi proses.",
    },
    {
      id: "seed-sisop-11",
      courseId: "course-sisop",
      topic: "Manajemen Memori",
      question: "Apa itu fragmentasi internal?",
      answer: "Sisa ruang memori yang tidak terpakai di dalam blok yang telah dialokasikan.",
      history: [
        [-36, "Baik", 9, 7, 14],
        [-22, "Baik", 10, 14, 14],
        [-8, "Sulit", 16, 14, 14],
        [0, "Baik", 9, 14, 14],
      ],
    },
  ],
};

export interface SeedData {
  profile: UserProfile;
  courses: Course[];
  cards: Flashcard[];
  logs: ReviewLog[];
}

/** Bangun seed segar dengan tanggal relatif ke hari ini. */
export function createSeedData(): SeedData {
  const today = todayISO();
  const examDates: Record<string, string> = {
    "course-sisop": addDaysISO(today, 3),
    "course-bio": addDaysISO(today, 6),
    "course-aljabar": addDaysISO(today, 15),
  };

  const courses = SEED.courses.map((course) => ({
    ...course,
    examDate: examDates[course.id] ?? addDaysISO(today, 30),
  }));

  const cards = SEED.cards.map((spec) => buildCard(spec, today));
  const logs = buildLogs(SEED.cards, today);

  return { profile: { ...SEED.profile }, courses, cards, logs };
}
