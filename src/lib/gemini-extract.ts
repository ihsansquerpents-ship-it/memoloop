/**
 * AI 1 · Convert images to text — logika inti Gemini yang dipakai BERSAMA
 * oleh route server (/api/extract-cards) dan panggilan langsung dari browser
 * (lib/gemini-browser.ts).
 *
 * Rantai model (fallback berurutan, dari paling akurat ke paling ringan):
 * - `gemini-3.8-flash` — model utama;
 * - `gemini-3.5-flash-lite` — cadangan pertama;
 * - `gemini-4-hydrogen` — cadangan terakhir.
 *
 * Bila sebuah model membalas 404 (tidak tersedia), 503 (server padat /
 * high demand), atau 429 (rate limit), permintaan otomatis dicoba ulang ke
 * model berikutnya setelah jeda singkat — tanpa menampilkan error lebih
 * dulu. Error hanya dilaporkan bila seluruh model gagal atau API key
 * ditolak (400/403).
 *
 * Modul ini murni (tanpa import Node/DOM) supaya aman dipakai di kedua sisi.
 */

import type { ProposedCard } from "./extraction";

/**
 * Urutan model: utama dulu, lalu cadangan bila model sebelumnya 404, 503
 * (high demand), atau 429 (rate limit). Paling akurat -> paling ringan.
 */
export const GEMINI_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
] as const;

export const GEMINI_API_BASE =
  "https://generativelanguage.googleapis.com/v1beta";

/** Nama model yang berhasil dipakai, dilaporkan kembali ke layar Unggah. */
export type GeminiFailureKind =
  /** 404 — model tidak ada; layak dicoba ke model berikutnya. */
  | "not_found"
  /** 429 — kuota/rate limit model ini habis untuk saat ini. */
  | "quota"
  /** 503 — server Gemini sedang padat (high demand). */
  | "overloaded"
  /** 400/403 — key tidak valid atau tidak punya izin. */
  | "key_rejected"
  /** Lokasi jaringan tidak didukung Gemini API. */
  | "location"
  /** Materi diblokir filter keamanan Gemini. */
  | "blocked"
  /** Respons Gemini bukan JSON valid / tidak bisa dipakai. */
  | "invalid"
  /** Timeout, jaringan, atau status 5xx lain. */
  | "other";

export interface GeminiFailure {
  kind: GeminiFailureKind;
  /** Pesan ringkas yang siap ditampilkan langsung ke pengguna. */
  message: string;
}

export interface GeminiParsed {
  extractedText?: unknown;
  lowConfidenceTerms?: unknown;
  proposedCards?: unknown;
}

/** Skema JSON terstruktur supaya Gemini membalas JSON murni yang stabil. */
export const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    extractedText: { type: "STRING" },
    lowConfidenceTerms: { type: "ARRAY", items: { type: "STRING" } },
    proposedCards: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          question: { type: "STRING" },
          answer: { type: "STRING" },
          needsCheck: { type: "BOOLEAN" },
        },
        required: ["question", "answer", "needsCheck"],
      },
    },
  },
  required: ["extractedText", "lowConfidenceTerms", "proposedCards"],
} as const;

export function buildGeminiPrompt(courseName: string, topic: string): string {
  return [
    "Kamu adalah asisten belajar MemoLoop untuk mahasiswa Indonesia.",
    "Baca materi kuliah pada lampiran ini (foto tulisan tangan, slide, atau PDF) dan lakukan OCR.",
    "Keluarkan HANYA JSON valid sesuai skema yang diberikan — tanpa penjelasan di luar JSON.",
    "",
    "Aturan:",
    '1. "extractedText": salin seluruh teks materi dengan rapi dalam bahasa aslinya (utamakan Bahasa Indonesia). BUANG nomor halaman, header, footer, nama kampus/lembaga, dan tulisan yang tidak relevan. Pertahankan struktur berpoin bila ada.',
    '2. "lowConfidenceTerms": daftar 0-6 istilah teknis pada teks yang berpotensi salah baca OCR (mis. nama ilmiah, simbol rumus, istilah asing). Hanya istilah yang benar-benar muncul di extractedText.',
    '3. "proposedCards": 3-6 pasangan tanya-jawab inti dalam Bahasa Indonesia untuk flashcard. Pertanyaan spesifik, jawaban ringkas maksimal 2 kalimat, wajib berdasarkan isi extractedText. Set "needsCheck": true hanya bila jawaban masih bersifat perkiraan atau kurang pasti.',
    "",
    `Mata kuliah: ${courseName}`,
    `Topik atau bab: ${topic}`,
  ].join("\n");
}

/**
 * Ambil pesan asli yang ringkas dari body error Google (bentuk
 * `{ "error": { "code": ..., "message": "...", "status": "..." } }`).
 */
export function upstreamMessage(detail: string): string {
  const trimmed = detail.trim();
  try {
    const parsed = JSON.parse(trimmed) as { error?: { message?: unknown } };
    const message = parsed?.error?.message;
    if (typeof message === "string" && message.trim()) {
      return message.trim().replace(/\s+/g, " ").slice(0, 220);
    }
  } catch {
    // bukan JSON — pakai potongan teks mentah di bawah
  }
  return trimmed.replace(/\s+/g, " ").slice(0, 220);
}

/**
 * Klasifikasikan status HTTP error Gemini menjadi pesan ringkas berbahasa
 * Indonesia yang memuat penyebab aslinya (key ditolak, kuota habis, lokasi
 * tidak didukung, dsb.).
 *
 * Selain status HTTP, penyebab "high demand" / "overloaded" dan batas kuota
 * juga dideteksi dari isi pesan error Google karena kadang datang dengan
 * status 500/400 alih-alih 503/429.
 */
export function classifyGeminiStatus(
  status: number,
  detail: string,
  model: string
): GeminiFailure {
  const origin = upstreamMessage(detail);

  // Error lokasi (FAILED_PRECONDITION) dilaporkan dengan label khusus agar
  // tidak salah dibaca sebagai masalah API Key.
  if (/location is not supported/i.test(origin)) {
    return {
      kind: "location",
      message: `Lokasi jaringanmu belum didukung Gemini API: ${origin} — coba gunakan koneksi internet yang berbeda.`,
    };
  }
  // "High demand" / "overloaded" bisa datang dengan status apa pun (kadang
  // 500) — deteksi dari pesan supaya tetap memicu beralih ke model cadangan.
  if (/high demand|overload(ed)?|service unavailable|server (is )?(busy|unavailable)/i.test(origin)) {
    return {
      kind: "overloaded",
      message: `Server Gemini sedang padat (${status}): ${origin}`,
    };
  }
  // Rate limit / kuota habis ("Resource has been exhausted", dsb.).
  if (/resource.{0,24}exhausted|rate limit|quota|too many requests/i.test(origin)) {
    return {
      kind: "quota",
      message: `Batas permintaan Gemini API tercapai (${status}): ${origin}`,
    };
  }
  if (status === 404) {
    return {
      kind: "not_found",
      message: `Model ${model} tidak tersedia (404): ${origin}`,
    };
  }
  if (status === 429) {
    return {
      kind: "quota",
      message: `Batas permintaan Gemini API tercapai (429): ${origin}`,
    };
  }
  if (status === 503) {
    return {
      kind: "overloaded",
      message: `Server Gemini sedang padat (503): ${origin}`,
    };
  }
  // Model dengan nama tertentu yang memang tidak ada kadang dibalas 400,
  // bukan 404 — jangan sampai dianggap key ditolak.
  if (
    new RegExp(`\\b${escapeRegExp(model)}\\b`, "i").test(origin) &&
    /not found|not supported|does not exist|unsupported|tidak tersedia/i.test(origin)
  ) {
    return {
      kind: "not_found",
      message: `Model ${model} tidak tersedia (${status}): ${origin}`,
    };
  }
  if (status === 400 || status === 403) {
    // Sesuai spesifikasi: error "API key not valid" (400/403) bersifat
    // permanen — langsung dilaporkan tanpa mencoba model lain.
    const keyLike =
      /api.?key|key not valid|invalid.{0,16}key|key.{0,16}invalid|expired|permission denied/i.test(origin);
    if (status === 403 || keyLike) {
      return {
        kind: "key_rejected",
        message: `Gemini API Key ditolak (${status}): ${origin} — periksa key di menu Profil dan privasi.`,
      };
    }
    // 400 non-key (mis. payload bermasalah) layak dicoba ke model cadangan.
    return {
      kind: "other",
      message: `Permintaan ditolak Gemini (${status}): ${origin}`,
    };
  }
  return {
    kind: "other",
    message: `Gemini API gagal (${status}): ${origin}`,
  };
}

/** Loloskan karakter khusus regex sebelum menyisipkan nama model ke pola. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Parse teks balasan Gemini menjadi objek JSON dengan toleransi:
 * buang pagar markdown ```json … ``` lalu, bila perlu, ambil blok
 * objek `{ … }` pertama hingga terakhir. Null bila tetap gagal.
 */
export function parseGeminiJson(raw: string): GeminiParsed | null {
  let text = raw.trim();
  const fence = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fence?.[1]) text = fence[1].trim();

  const tryParse = (candidate: string): GeminiParsed | null => {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      return typeof parsed === "object" && parsed !== null
        ? (parsed as GeminiParsed)
        : null;
    } catch {
      return null;
    }
  };

  const direct = tryParse(text);
  if (direct) return direct;

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end > start) {
    const sliced = tryParse(text.slice(start, end + 1));
    if (sliced) return sliced;
  }
  return null;
}

/** Sanitasi daftar istilah berkeyakinan rendah dari respons Gemini. */
export function sanitizeGeminiTerms(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const terms: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const term = item.trim();
    if (term.length < 2 || seen.has(term.toLowerCase())) continue;
    seen.add(term.toLowerCase());
    terms.push(term);
    if (terms.length >= 8) break;
  }
  return terms;
}

/** Sanitasi daftar kartu usulan — buang entri tanpa pertanyaan/jawaban. */
export function sanitizeGeminiCards(value: unknown): ProposedCard[] {
  if (!Array.isArray(value)) return [];
  const cards: ProposedCard[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    const question =
      typeof record.question === "string" ? record.question.trim() : "";
    const answer = typeof record.answer === "string" ? record.answer.trim() : "";
    if (!question || !answer) continue;
    cards.push({ question, answer, needsCheck: record.needsCheck === true });
  }
  return cards;
}

/** Bentuk body generateContent yang kita perlukan saat membaca hasil. */
export interface GeminiResponseBody {
  promptFeedback?: { blockReason?: unknown };
  candidates?: Array<{
    finishReason?: unknown;
    content?: { parts?: Array<{ text?: unknown }> };
  }>;
}

/**
 * Gabungkan seluruh part teks dari kandidat pertama dan deteksi pemblokiran
 * keamanan / finishReason yang tidak normal.
 */
export function readGeminiCandidate(data: GeminiResponseBody): {
  blockReason?: string;
  finishReason?: string;
  text: string;
} {
  const blockReason =
    typeof data?.promptFeedback?.blockReason === "string"
      ? data.promptFeedback.blockReason
      : undefined;
  const candidate = data?.candidates?.[0];
  const finishReason =
    typeof candidate?.finishReason === "string"
      ? candidate.finishReason
      : undefined;
  const parts = candidate?.content?.parts;
  const text = Array.isArray(parts)
    ? parts
        .map((part) => (typeof part?.text === "string" ? part.text : ""))
        .join("")
        .trim()
    : "";
  return { blockReason, finishReason, text };
}

/**
 * Apakah kegagalan model ini layak dicoba ulang ke model cadangan berikutnya?
 * Sesuai prinsip retry: 404 (model tidak tersedia), 503 (server padat /
 * high demand), dan 429 (rate limit) jelas dicoba ulang; kegagalan lain
 * (materi diblokir, JSON tidak valid, timeout, 5xx lain) juga layak dicoba
 * karena bisa spesifik per model. Satu-satunya kegagalan permanen adalah
 * API key ditolak (400/403 "API key not valid") — error langsung
 * ditampilkan tanpa mencoba model lain.
 */
export function shouldSwitchModel(kind: GeminiFailureKind): boolean {
  return kind !== "key_rejected";
}

/**
 * Keterangan peralihan model yang dikirim ke UI tepat sebelum mencoba model
 * cadangan — tombol konversi memakai `buttonLabel`, penjelasan lengkap
 * ditampilkan di bawah tombol lewat `detail`.
 */
export interface GeminiSwitchNotice {
  /** Label pendek untuk ditampilkan pada tombol konversi. */
  buttonLabel: string;
  /** Penjelasan sedikit lebih panjang di bawah tombol. */
  detail: string;
}

/**
 * Susun keterangan peralihan sesuai penyebab kegagalan model sebelumnya.
 * `nextModel` adalah nama model cadangan yang akan dicoba.
 */
export function buildSwitchNotice(
  previousKind: GeminiFailureKind,
  nextModel: string
): GeminiSwitchNotice {
  switch (previousKind) {
    case "not_found":
      return {
        buttonLabel: "Model utama tidak tersedia, mencoba model cadangan…",
        detail: `Model sebelumnya tidak tersedia — beralih ke ${nextModel}…`,
      };
    case "overloaded":
      return {
        buttonLabel: "Server sibuk, mencoba model cadangan…",
        detail: `Server Gemini sedang padat — beralih ke ${nextModel}…`,
      };
    case "quota":
      return {
        buttonLabel: "Server sibuk, mencoba model cadangan…",
        detail: `Batas permintaan Gemini tercapai — beralih ke ${nextModel}…`,
      };
    default:
      return {
        buttonLabel: "Server sibuk, mencoba model cadangan…",
        detail: `Mencoba model cadangan ${nextModel}…`,
      };
  }
}

/**
 * Susun pesan error AKHIR setelah seluruh model dalam daftar dicoba dan
 * tetap gagal. Pesan model pertama (utama) dipakai sebagai penyebab utama —
 * bukan pesan model terakhir yang bisa jadi sekadar 404 model cadangan —
 * lalu diberi keterangan bahwa semua model cadangan sudah dicoba.
 */
export function composeExhaustedMessage(
  models: readonly string[],
  failures: GeminiFailure[]
): GeminiFailure {
  const first = failures[0];
  if (!first) {
    return {
      kind: "other",
      message: "Tidak ada model Gemini yang bisa dipakai.",
    };
  }
  if (failures.length <= 1 || models.length <= 1) return first;
  const fallbackNames = models.slice(1).join(", ");
  return {
    kind: first.kind,
    message: `${first.message} — model cadangan (${fallbackNames}) juga sudah dicoba tanpa hasil.`,
  };
}

/** Jeda 1,5 detik sebelum mencoba model cadangan agar server yang padat sempat mereda. */
export const MODEL_SWITCH_DELAY_MS = 1500;

/** Jeda sederhana berbasis Promise. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
