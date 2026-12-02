/**
 * Fase 2 · Unggah — deteksi kemiripan pertanyaan untuk fitur "Gabung"
 * (menghindari kartu duplikat). Semua perbandingan berjalan lokal di
 * browser: tidak ada data yang dikirim ke mana pun.
 */

import type { CardMatch } from "./extraction";
import type { Flashcard } from "./types";

/** Skor minimum agar sebuah usulan dianggap mirip kartu yang sudah ada. */
export const SIMILARITY_THRESHOLD = 0.65;

/**
 * Kata tanya dan kata fungsi umum dalam bahasa Indonesia — tidak membantu
 * membedakan dua pertanyaan, jadi dibuang sebelum membandingkan.
 */
const STOPWORDS = new Set([
  "apa", "adalah", "itu", "ini", "yang", "dimaksud", "maksud", "dengan",
  "dari", "sebutkan", "jelaskan", "bagaimana", "mengapa", "kenapa", "siapa",
  "kapan", "di", "ke", "dalam", "untuk", "pada", "antara", "tersebut",
  "suatu", "sebuah", "berikut", "tentang", "atau", "dan", "bawah", "atas",
  "beda", "perbedaan", "fungsi", "utama", "peran", "saat", "mana", "kah",
]);

function contentTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, " ")
      .split(/\s+/)
      .filter((token) => token.length > 1 && !STOPWORDS.has(token))
  );
}

/**
 * Skor kemiripan 0–1 antara dua pertanyaan.
 * Menggabungkan koefisien Dice (keseimbangan dua arah) dengan containment
 * yang dikalikan rasio panjang, sehingga pertanyaan pendek seperti
 * "Apa itu deadlock?" tidak otomatis dianggap mirip dengan pertanyaan
 * panjang yang kebetulan menyebut kata yang sama.
 */
export function questionSimilarity(a: string, b: string): number {
  const tokensA = contentTokens(a);
  const tokensB = contentTokens(b);

  if (tokensA.size === 0 || tokensB.size === 0) {
    return a.trim().toLowerCase() === b.trim().toLowerCase() ? 1 : 0;
  }

  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) intersection++;
  }
  if (intersection === 0) return 0;

  const dice = (2 * intersection) / (tokensA.size + tokensB.size);
  const balance =
    Math.min(tokensA.size, tokensB.size) / Math.max(tokensA.size, tokensB.size);
  const containment = intersection / Math.min(tokensA.size, tokensB.size);

  return Math.max(dice, containment * balance);
}

/**
 * Cari kartu lama yang paling mirip dengan sebuah pertanyaan usulan.
 * Mengembalikan null bila tidak ada yang melewati ambang kemiripan.
 */
export function findBestMatch(
  proposedQuestion: string,
  cards: Flashcard[],
  courses: ReadonlyArray<{ id: string; name: string }>
): CardMatch | null {
  let best: CardMatch | null = null;

  for (const card of cards) {
    const score = questionSimilarity(proposedQuestion, card.question);
    if (best === null || score > best.similarity) {
      best = {
        cardId: card.id,
        question: card.question,
        courseName: courses.find((c) => c.id === card.courseId)?.name ?? "",
        similarity: score,
      };
    }
  }

  if (best && best.similarity >= SIMILARITY_THRESHOLD) {
    return best;
  }
  return null;
}
