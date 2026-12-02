/**
 * Fase 2 · Unggah — tipe bersama untuk konversi materi (AI 1) dan utilitas
 * penyorotan istilah berkeyakinan rendah. Dipakai oleh route API
 * (/api/extract-cards) dan layar Unggah, tanpa menyentuh struktur data inti.
 */

/** Usulan pasangan tanya-jawab hasil ekstraksi AI 1. */
export interface ProposedCard {
  question: string;
  answer: string;
  needsCheck: boolean;
}

/** Bentuk respons POST /api/extract-cards (mode Gemini maupun fallback). */
export interface ExtractCardsResponse {
  mode: "gemini" | "fallback";
  note: string | null;
  /**
   * Gaya tampilan catatan: "info" netral (fallback tanpa Gemini API Key —
   * pengguna tinggal memasang key di menu Profil dan privasi) atau
   * "warning" (mis. teks OCR terbaca tetapi Gemini gagal menyusun kartu).
   * Tidak diisi = gaya warning demi kompatibilitas.
   */
  noteKind?: "info" | "warning";
  /** Nama model Gemini yang berhasil dipakai (mis. gemini-3.8-flash). */
  modelUsed?: string;
  extractedText: string;
  lowConfidenceTerms: string[];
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
