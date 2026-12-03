/**
 * Fase 2 · Unggah — tipe bersama untuk konversi materi (AI 1) dan utilitas
 * penyorotan istilah berkeyakinan rendah. Dipakai oleh layar Unggah; seluruh
 * konversi berjalan lokal di browser (pdfjs-dist + tesseract.js), tanpa
 * menyentuh struktur data inti.
 */

/** Usulan pasangan tanya-jawab hasil ekstraksi AI 1. */
export interface ProposedCard {
  question: string;
  answer: string;
  needsCheck: boolean;
}

/**
 * Hasil konversi lokal (AI 1). Kartu usulan TIDAK lagi dihasilkan saat
 * konversi — kartu disusun oleh generateCardsFromText setelah pengguna
 * mengonfirmasi teksnya, sehingga `proposedCards` selalu kosong di sini
 * (dipertahankan demi bentuk tipe yang kompatibel).
 */
export interface ExtractCardsResponse {
  mode: "local";
  note: string | null;
  /**
   * Gaya tampilan catatan: "success" hijau tenang (diproses lokal di
   * browser), "info" netral, atau "warning" (periksa hasil).
   */
  noteKind?: "success" | "info" | "warning";
  /** Asal teks: bacaan PDF, OCR PDF hasil pindai, atau OCR foto. */
  source?: "pdf-text" | "pdf-ocr" | "image-ocr";
  extractedText: string;
  lowConfidenceTerms: string[];
  /** Selalu kosong — kartu dibuat saat teks diterima pengguna. */
  proposedCards: ProposedCard[];
}

/** Kartu lama yang paling mirip dengan sebuah pertanyaan usulan. */
export interface CardMatch {
  cardId: string;
  question: string;
  courseName: string;
  similarity: number;
}

/** Satu baris kartu usulan pada panel "Kartu yang diusulkan". */
export interface ProposedCardRow {
  localId: string;
  question: string;
  answer: string;
  needsCheck: boolean;
  checked: boolean;
  editing: boolean;
  draftQuestion: string;
  draftAnswer: string;
  /** Terisi bila baris digabung ke kartu lama (tanpa membuat duplikat). */
  mergeIntoId: string | null;
  match: CardMatch | null;
}

/** Segmen teks; `highlight` menandai istilah berkeyakinan rendah. */
export interface TextPart {
  text: string;
  highlight: boolean;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Pisah teks menjadi segmen; segmen yang cocok dengan salah satu `terms`
 * ditandai agar UI memberi sorotan kuning (#FEF08A).
 * Pencocokan tidak peka kapital dan menghormati batas kata.
 */
export function splitTextWithTerms(text: string, terms: string[]): TextPart[] {
  const cleaned = terms
    .map((term) => term.trim())
    .filter((term) => term.length > 1);
  if (cleaned.length === 0 || !text) {
    return [{ text, highlight: false }];
  }

  const pattern = cleaned
    .map((term) => escapeRegExp(term))
    .sort((a, b) => b.length - a.length)
    .join("|");

  let regex: RegExp;
  try {
    regex = new RegExp(
      `(?<![\\p{L}\\p{N}_])(?:${pattern})(?![\\p{L}\\p{N}_])`,
      "giu"
    );
  } catch {
    regex = new RegExp(`\\b(?:${pattern})\\b`, "gi");
  }

  const parts: TextPart[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(regex)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, index), highlight: false });
    }
    parts.push({ text: match[0], highlight: true });
    lastIndex = index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), highlight: false });
  }
  return parts;
}
