import type { ProposedCard } from "./extraction";

/**
 * Fase 2 · Unggah — mode fallback AI 1.
 * Bila Gemini API Key belum dipasang (baik dari perangkat pengguna maupun
 * process.env), endpoint /api/extract-cards mengembalikan respons simulasi
 * yang realistis sesuai topik yang diinput pengguna agar seluruh alur
 * aplikasi bisa diuji tanpa hambatan. Mode ini HANYA aktif saat key kosong —
 * bila key terpasang namun panggilan gagal, endpoint melaporkan pesan error
 * ringkas (kuota habis / key ditolak) tanpa simulasi.
 */

interface FallbackContent {
  extractedText: string;
  lowConfidenceTerms: string[];
  proposedCards: ProposedCard[];
}

interface FallbackTemplate extends FallbackContent {
  keywords: string[];
}

/**
 * Catatan: beberapa pertanyaan usulan sengaja dibuat sama dengan kartu contoh
 * di data awal (seed) supaya fitur deteksi duplikasi + tombol "Gabung"
 * bisa langsung dicoba tanpa perlu menyiapkan data khusus.
 */
const TEMPLATES: FallbackTemplate[] = [
  {
    keywords: ["deadlock", "kebuntuan"],
    extractedText: [
      "Catatan Sistem Operasi — Bab Deadlock",
      "",
      "Deadlock terjadi ketika dua proses atau lebih saling menunggu sumber daya yang dipegang pihak lain sehingga tidak ada satu pun yang bisa melanjutkan eksekusi.",
      "",
      "Empat syarat wajib terjadinya deadlock (semua harus terpenuhi bersamaan):",
      "1. Mutual exclusion — sumber daya tidak dapat dipakai bersama oleh dua proses.",
      "2. Hold and wait — proses memegang sumber daya sambil menunggu sumber daya lain.",
      "3. No preemption — sumber daya tidak dapat direbut paksa dari proses yang memegangnya.",
      "4. Circular wait — terbentuk rantai melingkar antara proses dan sumber daya.",
      "",
      "Strategi menghadapi deadlock: pencegahan (mematahkan salah satu syarat di atas), penghindaran (algoritma banker), serta deteksi dan pemulihan. Algoritma banker hanya aman dipakai bila kebutuhan sumber daya maksimum setiap proses sudah diketahui sejak awal.",
    ].join("\n"),
    lowConfidenceTerms: ["preemption", "banker", "circular wait", "mutual exclusion"],
    proposedCards: [
      {
        question: "Apa itu deadlock?",
        answer:
          "Kondisi dua proses atau lebih saling menunggu sumber daya yang dipegang pihak lain sehingga tidak bisa melanjutkan eksekusi.",
        needsCheck: false,
      },
      {
        question: "Sebutkan empat syarat terjadinya deadlock.",
        answer: "Mutual exclusion, hold and wait, no preemption, dan circular wait.",
        needsCheck: false,
      },
      {
        question: "Kapan algoritma banker aman dipakai untuk penghindaran deadlock?",
        answer:
          "Saat kebutuhan sumber daya maksimum setiap proses sudah diketahui sejak awal.",
        needsCheck: true,
      },
    ],
  },
  {
    keywords: ["penjadwalan", "round robin", "sjf", "scheduler", "cpu"],
    extractedText: [
      "Catatan Sistem Operasi — Penjadwalan CPU",
      "",
      "Penjadwalan CPU menentukan proses mana yang berjalan pada prosesor. FCFS menjalankan proses sesuai urutan kedatangan; SJF memilih burst time terpendek lebih dulu dan terbukti optimal untuk rata-rata waktu tunggu.",
      "",
      "Round Robin memberi setiap proses time slice (time quantum) yang sama, lalu memindahkannya ke akhir antrian bila belum selesai. Time quantum terlalu kecil membuat context switch terlalu sering sehingga overhead naik; terlalu besar membuatnya mirip FCFS.",
      "",
      "Penjadwalan preemptive dapat merebut CPU dari proses yang sedang berjalan, sedangkan non-preemptive menunggu proses melepas CPU secara sukarela.",
    ].join("\n"),
    lowConfidenceTerms: ["preemptive", "time quantum", "burst time", "context switch"],
    proposedCards: [
      {
        question: "Bagaimana algoritma Round Robin menjalankan proses?",
        answer:
          "Setiap proses mendapat time slice, lalu kembali ke akhir antrian jika belum selesai.",
        needsCheck: false,
      },
      {
        question: "Apa akibat time quantum yang terlalu kecil?",
        answer: "Context switch terjadi terlalu sering sehingga overhead sistem naik.",
        needsCheck: false,
      },
      {
        question:
          "Mengapa Round Robin dengan time quantum sangat besar menjadi mirip FCFS?",
        answer:
          "Karena proses nyaris selalu selesai dalam satu giliran sehingga urutan kedatangan yang menentukan.",
        needsCheck: true,
      },
    ],
  },
  {
    keywords: ["memori", "paging", "thrashing", "page", "frame", "virtual"],
    extractedText: [
      "Catatan Sistem Operasi — Manajemen Memori",
      "",
      "Memori virtual memisahkan alamat logis yang dilihat proses dari alamat fisik memori. Tabel halaman (page table) memetakan nomor halaman virtual ke frame memori fisik.",
      "",
      "Saat proses mengakses halaman yang belum berada di memori, terjadi page fault: sistem mengambil halaman dari disk lalu memuatnya ke frame yang tersedia. Kebijakan penggantian menentukan halaman mana yang dikeluarkan.",
      "",
      "Thrashing terjadi bila sistem lebih sibuk melakukan paging daripada mengeksekusi proses. Fragmentasi internal menyisakan ruang tak terpakai di dalam blok alokasi; fragmentasi eksternal meninggalkan celah kecil di antara blok-blok terpakai.",
    ].join("\n"),
    lowConfidenceTerms: ["page fault", "thrashing", "page table", "frame"],
    proposedCards: [
      {
        question: "Apa fungsi tabel halaman (page table)?",
        answer: "Memetakan nomor halaman virtual ke frame memori fisik.",
        needsCheck: false,
      },
      {
        question: "Apa itu thrashing?",
        answer:
          "Kondisi sistem lebih sibuk melakukan paging daripada mengeksekusi proses.",
        needsCheck: false,
      },
      {
        question: "Apa yang terjadi saat page fault?",
        answer:
          "Sistem mengambil halaman dari disk lalu memuatnya ke frame memori fisik.",
        needsCheck: true,
      },
    ],
  },
  {
    keywords: ["mitokondria", "respirasi", "atp", "krebs", "glikolisis", "sitokrom"],
    extractedText: [
      "Catatan Biologi Sel — Mitokondria & Respirasi Sel",
      "",
      "Mitokondria adalah organel penghasil ATP melalui respirasi seluler. Membran dalamnya membentuk krista yang memperluas permukaan untuk oksidatif fosforilasi, sementara matriks menjadi tempat berlangsungnya siklus Krebs.",
      "",
      "Tahapan respirasi seluler: glikolisis di sitoplasma (menghasilkan 2 ATP bersih), siklus Krebs di matriks, lalu rantai transpor elektron pada membran dalam. Oksigen bertindak sebagai akseptor elektron terakhir dan membentuk air; tanpa oksigen, alur oksidatif fosforilasi terhenti.",
    ].join("\n"),
    lowConfidenceTerms: ["oksidatif fosforilasi", "Krebs", "matriks", "akseptor"],
    proposedCards: [
      {
        question: "Apa fungsi utama mitokondria?",
        answer: "Menghasilkan ATP melalui respirasi seluler.",
        needsCheck: false,
      },
      {
        question: "Di bagian mana siklus Krebs berlangsung dalam mitokondria?",
        answer: "Di matriks mitokondria.",
        needsCheck: false,
      },
      {
        question: "Mengapa oksigen penting dalam rantai transpor elektron?",
        answer:
          "Oksigen menjadi akseptor elektron terakhir lalu membentuk air; tanpa oksigen alur terhenti.",
        needsCheck: true,
      },
    ],
  },
  {
    keywords: ["protein", "transkripsi", "translasi", "kodon", "mrna", "trna", "rna"],
    extractedText: [
      "Catatan Biologi Sel — Sintesis Protein",
      "",
      "Sintesis protein berlangsung dua tahap: transkripsi (DNA menjadi mRNA di inti) dan translasi (mRNA menjadi rantai polipeptida di ribosom).",
      "",
      "Saat translasi, kodon AUG menandai titik awal dan mengodekan metionin. tRNA membawa asam amino yang cocok dengan antikodon, satu per satu memperpanjang rantai hingga kodon stop terbaca. Hasil akhirnya rantai polipeptida yang dilipat menjadi protein fungsional.",
    ].join("\n"),
    lowConfidenceTerms: ["kodon", "AUG", "antikodon", "polipeptida"],
    proposedCards: [
      {
        question: "Kodon apa yang menandai awal translasi?",
        answer: "AUG, yang mengodekan asam amino metionin.",
        needsCheck: false,
      },
      {
        question: "Apa peran tRNA saat translasi?",
        answer: "Membawa asam amino yang cocok dengan kodon di mRNA.",
        needsCheck: false,
      },
      {
        question: "Apa hasil akhir proses translasi?",
        answer: "Rantai polipeptida yang akan dilipat menjadi protein fungsional.",
        needsCheck: false,
      },
    ],
  },
  {
    keywords: ["struktur sel", "organel", "ribosom", "lisosom", "prokariot", "eukariot"],
    extractedText: [
      "Catatan Biologi Sel — Struktur Sel",
      "",
      "Sel eukariot memiliki inti sejati yang dibungkus membran; sel prokariot tidak. Ribosom menjadi tempat sintesis protein, sedangkan lisosom mencerna materi di dalam sel menggunakan enzim hidrolitik.",
      "",
      "Mitokondria dan kloroplas memiliki DNA sendiri sehingga disebut organel semi-otonom. Retikulum endoplasma kasar berperan dalam sintesis dan transpor protein. Seluruh organel bekerja dalam satu sistem yang saling bergantung.",
    ].join("\n"),
    lowConfidenceTerms: ["hidrolitik", "prokariot", "eukariot"],
    proposedCards: [
      {
        question: "Organel mana yang menjadi tempat sintesis protein?",
        answer: "Ribosom.",
        needsCheck: false,
      },
      {
        question: "Apa perbedaan sel prokariot dan eukariot?",
        answer:
          "Prokariot tidak memiliki inti bermembran; eukariot memiliki inti sejati.",
        needsCheck: false,
      },
      {
        question: "Mengapa mitokondria disebut organel semi-otonom?",
        answer: "Karena memiliki DNA sendiri dan mampu mereplikasi diri.",
        needsCheck: true,
      },
    ],
  },
  {
    keywords: ["determinan", "matriks"],
    extractedText: [
      "Catatan Aljabar Linear — Determinan Matriks",
      "",
      "Determinan matriks 2x2 dengan baris [a b] dan [c d] dihitung sebagai ad - bc. Untuk matriks 3x3, determinan dihitung dengan pengembangan kofaktor sepanjang satu baris atau kolom.",
      "",
      "Sifat penting: menukar dua baris mengubah tanda determinan; determinan bernilai nol saat baris atau kolomnya bergantung linear (matriks singular). Determinan juga muncul sebagai faktor penskalaan luas pada transformasi linear.",
    ].join("\n"),
    lowConfidenceTerms: ["kofaktor", "singular"],
    proposedCards: [
      {
        question: "Bagaimana menghitung determinan matriks 2x2?",
        answer: "ad - bc untuk matriks dengan baris [a b] dan [c d].",
        needsCheck: false,
      },
      {
        question: "Kapan determinan sebuah matriks bernilai nol?",
        answer: "Saat baris atau kolomnya bergantung linear (matriks singular).",
        needsCheck: false,
      },
      {
        question: "Bagaimana determinan matriks 3x3 dihitung?",
        answer: "Dengan pengembangan kofaktor sepanjang satu baris atau kolom.",
        needsCheck: true,
      },
    ],
  },
  {
    keywords: ["persamaan linear", "eliminasi", "gauss", "spl", "variabel bebas"],
    extractedText: [
      "Catatan Aljabar Linear — Sistem Persamaan Linear",
      "",
      "Bentuk eselon baris: leading entry setiap baris berada lebih ke kanan daripada baris di atasnya. Eliminasi Gauss mengubah matriks menjadi eselon baris; Gauss-Jordan melanjutkan hingga eselon tereduksi.",
      "",
      "Sistem punya solusi tunggal bila setiap variabel punya pivot, tak hingga banyak solusi bila muncul baris nol dengan variabel bebas, dan tidak punya solusi bila diperoleh baris kontradiksi.",
    ].join("\n"),
    lowConfidenceTerms: ["eselon", "Gauss-Jordan", "variabel bebas", "pivot"],
    proposedCards: [
      {
        question: "Apa itu bentuk eselon baris?",
        answer:
          "Bentuk matriks di mana leading entry setiap baris berada lebih ke kanan daripada baris di atasnya.",
        needsCheck: false,
      },
      {
        question: "Kapan sistem persamaan linear punya tak hingga banyak solusi?",
        answer: "Saat eliminasi menghasilkan baris nol sehingga ada variabel bebas.",
        needsCheck: false,
      },
      {
        question: "Apa beda eliminasi Gauss dan Gauss-Jordan?",
        answer:
          "Gauss berhenti di bentuk eselon baris; Gauss-Jordan melanjutkan hingga eselon tereduksi.",
        needsCheck: false,
      },
    ],
  },
  {
    keywords: ["ruang vektor", "vektor", "basis", "linear bebas", "merentang"],
    extractedText: [
      "Catatan Aljabar Linear — Ruang Vektor",
      "",
      "Himpunan vektor disebut ruang vektor bila tertutup terhadap penjumlahan dan perkalian skalar serta memenuhi seluruh aksioma ruang vektor.",
      "",
      "Basis adalah himpunan vektor bebas linear yang merentang seluruh ruang. Jumlah vektor dalam basis menentukan dimensi ruang. Himpunan yang sudah merentang tetapi masih bergantung linear dapat direduksi menjadi basis.",
    ].join("\n"),
    lowConfidenceTerms: ["merentang", "bebas linear", "dimensi"],
    proposedCards: [
      {
        question: "Apa definisi basis pada ruang vektor?",
        answer: "Himpunan vektor bebas linear yang merentang seluruh ruang.",
        needsCheck: false,
      },
      {
        question: "Kapan himpunan vektor disebut ruang vektor?",
        answer:
          "Jika tertutup terhadap penjumlahan vektor dan perkalian skalar, serta memenuhi aksioma ruang vektor.",
        needsCheck: false,
      },
      {
        question: "Apa itu dimensi ruang vektor?",
        answer: "Jumlah vektor dalam basis ruang tersebut.",
        needsCheck: false,
      },
    ],
  },
];

/** Template umum untuk topik yang tidak cocok dengan template mana pun. */
function genericContent(courseName: string, topic: string): FallbackContent {
  const cleanTopic = topic.trim() || "Materi kuliah";
  return {
    extractedText: [
      `Catatan ${courseName || "kuliah"} — ${cleanTopic}`,
      "",
      `${cleanTopic} merupakan konsep inti yang sering diuji. Ringkasan ini mencakup definisi, prinsip utama, dan cara analisisnya.`,
      "",
      "1. Definisi — menjelaskan bagaimana komponen yang terkait saling berinteraksi membentuk pola yang dapat dianalisis secara sistematis.",
      "2. Prinsip utama — tiga hal yang perlu dikuasai: karakteristik dasar, mekanisme yang menghubungkan komponen, dan batasan penerapannya.",
      "3. Metode analisis — pendekatan kualitatif dipakai memahami pola, pendekatan kuantitatif memverifikasi hasil secara empiris.",
      "4. Tip ujian — soal lazimnya menguji definisi, perbandingan dua konsep, dan penerapan singkat pada satu kasus.",
    ].join("\n"),
    lowConfidenceTerms: ["empiris", "kuantitatif"],
    proposedCards: [
      {
        question: `Apa definisi ${cleanTopic}?`,
        answer:
          "Konsep yang menjelaskan bagaimana komponen terkait saling berinteraksi membentuk pola yang dapat dianalisis secara sistematis.",
        needsCheck: true,
      },
      {
        question: `Sebutkan tiga prinsip utama yang perlu dikuasai pada ${cleanTopic}.`,
        answer:
          "Karakteristik dasar, mekanisme yang menghubungkan komponen, dan batasan penerapannya.",
        needsCheck: false,
      },
      {
        question: `Kapan pendekatan kuantitatif dipakai dalam menganalisis ${cleanTopic}?`,
        answer: "Saat hasil analisis pola perlu diverifikasi secara empiris.",
        needsCheck: true,
      },
    ],
  };
}

/**
 * Bangun respons simulasi berdasarkan topik yang diinput pengguna.
 * Template yang cocok dipakai apa adanya; topik lain memakai template umum
 * yang mengikuti nama topik dan mata kuliah.
 */
export function buildFallbackContent(
  courseName: string,
  topic: string
): FallbackContent {
  const haystack = `${topic} ${courseName}`.toLowerCase();
  for (const template of TEMPLATES) {
    if (template.keywords.some((keyword) => haystack.includes(keyword))) {
      return {
        extractedText: template.extractedText,
        lowConfidenceTerms: template.lowConfidenceTerms,
        proposedCards: template.proposedCards,
      };
    }
  }
  return genericContent(courseName, topic);
}
