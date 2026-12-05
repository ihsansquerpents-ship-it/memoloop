/**
 * AI 1 · Generator flashcard lokal (browser) — mengolah teks materi yang
 * sudah dikonfirmasi pengguna menjadi 4-8 pasangan tanya-jawab (T:/J:),
 * tanpa memanggil Gemini API maupun API eksternal lain.
 *
 * Strategi penilaian (urut dari yang paling diprioritaskan):
 * 1. Kalimat definisi & fungsi — mengandung "adalah", "merupakan", "yaitu",
 *    "didefinisikan sebagai", "berfungsi untuk", atau "bertujuan untuk"
 *    menjadi pertanyaan konseptual ("Apa yang dimaksud dengan ...?").
 * 2. Subjudul/bab dan poin bernomor yang diikuti kalimat penjelas.
 * 3. Cadangan isian (lengkapi kalimat) dari kalimat panjang yang belum
 *    terpakai — selalu ditandai "perlu dicek".
 *
 * Penanda kualitas:
 * - Kartu yang memuat kata dari `lowConfidenceTerms` (hasil OCR kurang
 *   meyakinkan) atau jawaban yang terlalu singkat ditandai
 *   `needsCheck: true` (badge kuning "Perlu dicek").
 * - Deduplikasi antar-usulan dengan skor kemiripan kata; pembandingan
 *   dengan kartu yang sudah dimiliki pengguna (badge abu-abu "Mirip kartu
 *   yang sudah ada" + tombol Gabung) dilakukan di layar Unggah lewat
 *   `findBestMatch`.
 */

import { questionSimilarity } from "./text-similarity";

export interface GeneratedCard {
  question: string;
  answer: string;
  needsCheck: boolean;
}

interface Candidate extends GeneratedCard {
  /** Skor prioritas: makin tinggi makin dipilih saat dibatasi 8 kartu. */
  score: number;
  /** Ditandai bila berasal dari cadangan isian (selalu perlu dicek). */
  cloze: boolean;
}

const TARGET_MAX = 8;
/** Jawaban sependek ini dianggap terlalu singkat (perlu dicek). */
const MIN_ANSWER_CHARS = 25;
const MAX_ANSWER_CHARS = 300;
/** Judul/subbab lebih panjang dari ini bukan judul lagi. */
const MAX_HEADING_CHARS = 60;
/** Skor kemiripan antar pertanyaan agar dianggap duplikat. */
const DUPLICATE_SIMILARITY = 0.7;

const DEFINITION_KEYWORDS = [
  "didefinisikan sebagai",
  "didefinisikan dengan",
  "merupakan",
  "adalah",
  "yaitu",
  "ialah",
] as const;

const FUNCTION_KEYWORDS = ["berfungsi untuk", "berfungsi sebagai"] as const;
const PURPOSE_KEYWORDS = ["bertujuan untuk"] as const;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Baris yang panjangnya wajar untuk dijadikan pertanyaan. */
function isUsableSubject(subject: string): boolean {
  const cleaned = subject.trim();
  return cleaned.length >= 2 && cleaned.length <= 60;
}

/** Bersihkan subjek dari penghubung awal, butir/nomor, dan tanda baca akhir. */
function cleanSubject(subject: string): string {
  return subject
    .trim()
    .replace(/^[•\-–*]?\s*(?:\d{1,2}[.)]\s*)?/, "")
    .replace(/^[•\-–*]\s*/, "")
    .replace(/^(adapun|sedangkan|dan|sedang|yaitu|ialah)\s+/i, "")
    .replace(/[\s,:;—–-]+$/, "")
    .trim();
}

/** Potong jawaban agar tetap ringkas namun utuh secara makna. */
function clampAnswer(answer: string): string {
  const text = answer.trim().replace(/\s{2,}/g, " ");
  if (text.length <= MAX_ANSWER_CHARS) return text;
  const cut = text.slice(0, MAX_ANSWER_CHARS);
  const lastStop = Math.max(cut.lastIndexOf("."), cut.lastIndexOf(","));
  return (lastStop > MIN_ANSWER_CHARS ? cut.slice(0, lastStop) : cut).trim();
}

/**
 * Pisahkan satu baris menjadi kalimat-kalimat (pembatas . ! ? ; diikuti
 * spasi). Baris tanpa tanda baca tetap dianggap satu kalimat.
 */
function splitSentences(line: string): string[] {
  return line
    .split(/(?<=[.!?;])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/**
 * Deteksi kalimat definisi/fungsi/tujuan dan bentuk pasangan tanya-jawab
 * konseptual dari kalimatnya. Bila satu kalimat memuat lebih dari satu kata
 * kunci (mis. "DBMS adalah X yang berfungsi untuk Y"), pemotongan memakai
 * kata kunci yang MUNCUL PERTAMA sehingga bagian sebelumnya menjadi subjek
 * yang bersih.
 */
function makeDefinitionCard(sentence: string): Candidate | null {
  type Hit = {
    kind: "definition" | "function" | "purpose";
    index: number;
  };

  // Kumpulkan semua kata kunci yang muncul di kalimat, lalu potong pada
  // kata kunci yang PERTAMA muncul agar subjeknya bersih.
  const hits: Hit[] = [];
  for (const [keywords, kind] of [
    [DEFINITION_KEYWORDS, "definition"],
    [FUNCTION_KEYWORDS, "function"],
    [PURPOSE_KEYWORDS, "purpose"],
  ] as const) {
    const lowered = sentence.toLowerCase();
    for (const keyword of keywords) {
      const index = lowered.indexOf(keyword);
      if (index !== -1) hits.push({ kind, index });
    }
  }
  const chosen = hits.sort((a, b) => a.index - b.index)[0] ?? null;
  if (!chosen) return null;

  const subject = cleanSubject(sentence.slice(0, chosen.index));
  if (!isUsableSubject(subject)) return null;

  let question: string;
  if (chosen.kind === "purpose") {
    question = `Apa tujuan dari ${subject}?`;
  } else if (chosen.kind === "function") {
    question = `Jelaskan fungsi dari ${subject}!`;
  } else {
    question = `Apa yang dimaksud dengan ${subject}?`;
  }

  const answer = clampAnswer(sentence);
  if (answer.length < MIN_ANSWER_CHARS) return null;

  return {
    question,
    answer,
    needsCheck: false,
    score: chosen.kind === "definition" ? 100 : 95,
    cloze: false,
  };
}

/** Bentuk kartu isian dari kalimat yang belum terpakai. */
function makeClozeCard(sentence: string): Candidate | null {
  const words = sentence.split(/\s+/);
  if (words.length < 6 || sentence.length < 40) return null;

  const STOPWORD = new Set([
    "yang", "dengan", "dari", "pada", "untuk", "dalam", "adalah", "akan",
    "karena", "sehingga", "dapat", "atau", "dan", "ini", "itu", "tidak",
    "bisa", "sudah", "juga", "agar", "saat", "oleh", "sebagai", "tersebut",
  ]);
  let targetIndex = -1;
  let targetLength = 0;
  for (let index = 0; index < words.length; index += 1) {
    const bare = words[index].toLowerCase().replace(/[^\p{L}\p{N}-]/gu, "");
    if (bare.length < 5 || STOPWORD.has(bare)) continue;
    if (bare.length > targetLength) {
      targetLength = bare.length;
      targetIndex = index;
    }
  }
  if (targetIndex === -1) return null;

  const blanked = [...words];
  blanked[targetIndex] = "_____";
  return {
    question: `Lengkapi: ${blanked.join(" ")}`,
    answer: words[targetIndex].replace(/[^\p{L}\p{N}-]/gu, ""),
    needsCheck: true,
    score: 40,
    cloze: true,
  };
}

/** Poin bernomor / berbutir: "1. Label — penjelasan". */
interface BulletPoint {
  label: string;
  rest: string;
}

function matchBullet(line: string): BulletPoint | null {
  const bullet = line.match(/^\s*(?:\d{1,2}[.)]|[•\-–*])\s+(.+)$/);
  if (!bullet) return null;
  const body = bullet[1].trim();
  const split = body.match(/^([^:—–]{2,60})[:—–]\s+(.{15,}.+)$/);
  if (split) {
    return { label: split[1].trim(), rest: split[2].trim() };
  }
  return { label: body, rest: "" };
}

/** Baris terlihat seperti judul/subbab: pendek, diawali kapital, dan bukan
 *  kalimat lengkap maupun lanjutan kalimat terpotong pembungkusan baris. */
function isHeadingLine(line: string): boolean {
  const text = line.trim();
  if (text.length === 0 || text.length > MAX_HEADING_CHARS) return false;
  if (/\d$/.test(text) && text.length < 12) return false; // nomor halaman
  if (/[.!?]$/.test(text)) return false; // kalimat lengkap
  if (matchBullet(text)) return false; // poin bernomor ditangani terpisah
  // Judul diawali huruf kapital/angka — huruf kecil menandakan baris ini
  // lanjutan kalimat sebelumnya yang terpotong bungkus baris (OCR).
  if (!/^[\p{Lu}\d]/u.test(text)) return false;
  // Baris yang memuat kata kunci definisi/fungsi adalah kalimat, bukan judul.
  const lowered = text.toLowerCase();
  const allKeywords: string[] = [
    ...DEFINITION_KEYWORDS,
    ...FUNCTION_KEYWORDS,
    ...PURPOSE_KEYWORDS,
  ];
  if (allKeywords.some((keyword) => lowered.includes(keyword))) return false;
  return /[a-zA-Z\p{L}]/u.test(text);
}

/** Apakah pertanyaan/kartu ini memuat salah satu istilah berkeyakinan rendah? */
function containsLowConfidenceTerm(
  text: string,
  lowConfidenceTerms: string[]
): boolean {
  for (const term of lowConfidenceTerms) {
    const cleaned = term.trim();
    if (cleaned.length <= 1) continue;
    let pattern: RegExp;
    try {
      pattern = new RegExp(
        `(?<![\\p{L}\\p{N}_])${escapeRegExp(cleaned)}(?![\\p{L}\\p{N}_])`,
        "iu"
      );
    } catch {
      pattern = new RegExp(escapeRegExp(cleaned), "i");
    }
    if (pattern.test(text)) return true;
  }
  return false;
}

/**
 * Gabungkan baris kalimat yang terpotong pembungkusan baris (khas hasil OCR
 * dan ekstraksi PDF): baris tanpa tanda akhir kalimat yang diikuti baris
 * berawalan huruf kecil digabung menjadi satu kalimat utuh. Judul dan poin
 * bernomor tidak pernah digabung.
 */
function reflowWrappedLines(lines: string[]): string[] {
  const result: string[] = [];
  for (const line of lines) {
    const prev = result.length > 0 ? result[result.length - 1] : null;
    const joinable =
      prev !== null &&
      !/[.!?;:]$/.test(prev) &&
      !matchBullet(prev) &&
      !matchBullet(line) &&
      /^[\p{Ll}]/u.test(line);
    if (joinable) {
      result[result.length - 1] = `${prev} ${line}`;
    } else {
      result.push(line);
    }
  }
  return result;
}

/**
 * Susun 4-8 pasangan tanya-jawab dari teks materi yang sudah dikonfirmasi
 * pengguna. Seluruh analisis berjalan lokal di browser.
 */
export function generateCardsFromText(
  text: string,
  lowConfidenceTerms: string[] = []
): GeneratedCard[] {
  const lines = reflowWrappedLines(
    text
      .split(/\r?\n/)
      .map((line) => line.replace(/\s{2,}/g, " ").trim())
      .filter(Boolean)
  );
  if (lines.length === 0) return [];

  const candidates: Candidate[] = [];

  // --- 1) Kalimat definisi & fungsi dari seluruh kalimat ---
  for (const line of lines) {
    for (const sentence of splitSentences(line)) {
      const card = makeDefinitionCard(sentence);
      if (card) candidates.push(card);
    }
  }

  // --- 2) Subjudul & poin bernomor yang diikuti penjelas ---
  const consumed = new Set<number>();
  for (let index = 0; index < lines.length; index += 1) {
    if (consumed.has(index)) continue;
    const line = lines[index];
    const bullet = matchBullet(line);
    const heading = !bullet && isHeadingLine(line);
    if (!bullet && !heading) continue;

    const label = (bullet ? bullet.label : line)
      .replace(/[:：]\s*$/, "")
      .trim();
    if (!isUsableSubject(label)) continue;

    // Penjelasan: sisa baris poin, atau 1-2 baris berikutnya.
    let answer = bullet?.rest ?? "";
    if (!answer) {
      const collected: string[] = [];
      for (
        let next = index + 1;
        next < lines.length && collected.length < 2;
        next += 1
      ) {
        if (consumed.has(next)) break;
        const nextLine = lines[next];
        if (isHeadingLine(nextLine) || matchBullet(nextLine)) break;
        collected.push(nextLine);
        consumed.add(next);
        if (collected.join(" ").length > 160) break;
      }
      answer = collected.join(" ");
    }
    if (answer.length < MIN_ANSWER_CHARS) continue;

    candidates.push({
      question:
        heading && !bullet
          ? `Apa isi pokok bagian "${label}"?`
          : `Apa yang dimaksud dengan ${label}?`,
      answer: clampAnswer(answer),
      needsCheck: false,
      score: bullet ? 75 : 80,
      cloze: false,
    });
  }

  // --- 3) Cadangan isian dari kalimat panjang yang belum terpakai ---
  for (const line of lines) {
    for (const sentence of splitSentences(line)) {
      if (candidates.length >= TARGET_MAX * 2) break;
      if (sentence.length < 40) continue;
      const cloze = makeClozeCard(sentence);
      if (cloze) candidates.push(cloze);
    }
  }

  // --- Urutkan, buang duplikat, batasi 8 kartu terbaik ---
  const ranked = candidates.sort((a, b) => b.score - a.score);
  const picked: Candidate[] = [];
  for (const candidate of ranked) {
    if (picked.length >= TARGET_MAX) break;
    const duplicate = picked.some(
      (chosen) =>
        chosen.question.toLowerCase() === candidate.question.toLowerCase() ||
        questionSimilarity(chosen.question, candidate.question) >=
          DUPLICATE_SIMILARITY
    );
    if (duplicate) continue;
    picked.push(candidate);
  }

  // --- Penanda kualitas: istilah ragu-ragu atau jawaban terlalu singkat ---
  return picked.map((candidate) => ({
    question: candidate.question,
    answer: candidate.answer,
    needsCheck:
      candidate.cloze ||
      candidate.answer.length < MIN_ANSWER_CHARS ||
      containsLowConfidenceTerm(
        `${candidate.question} ${candidate.answer}`,
        lowConfidenceTerms
      ),
  }));
}
