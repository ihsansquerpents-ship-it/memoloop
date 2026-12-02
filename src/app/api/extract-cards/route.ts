import { NextRequest, NextResponse } from "next/server";

import { buildFallbackContent } from "@/lib/fallback-content";
import { getSessionUser } from "@/lib/server/session";
import type { ProposedCard } from "@/lib/extraction";

/**
 * Fase 2 · Unggah — POST /api/extract-cards.
 * Menerima FormData: `file` (JPG/PNG/PDF), `courseName`, `topic`.
 *
 * Gemini API Key dibaca dengan prioritas:
 * 1. Header `x-gemini-api-key` — key milik pengguna yang disimpan di
 *    localStorage perangkatnya (diatur lewat menu Profil dan privasi) dan
 *    dikirim setiap kali tombol "Konversi ke teks" ditekan.
 * 2. `process.env.GEMINI_API_KEY` — key server sebagai cadangan.
 *
 * Rantai model Gemini (fallback berurutan):
 * - `gemini-3.8-flash` sebagai model utama;
 * - bila model utama membalas 404 (model tidak tersedia), permintaan dicoba
 *   ulang otomatis ke `gemini-3.5-flash-lite`.
 * Kegagalan lain (429 kuota habis, 400/403 key ditolak, timeout, respons
 * tidak valid) TIDAK dipindahkan ke model lain melainkan dilaporkan apa
 * adanya dengan pesan ringkas dari Google supaya pengguna tahu penyebabnya.
 *
 * Mode simulasi HANYA aktif bila API key kosong. Bila key terpasang namun
 * panggilan gagal, endpoint membalas status error + pesan ringkas sehingga
 * layar Unggah menampilkan penyebab aslinya di kotak peringatan merah.
 *
 * Sejak fase multi-user: sesi pengguna aktif divalidasi lebih dulu —
 * permintaan tanpa sesi ditolak 401. Kartu terkonfirmasi lalu disimpan
 * lewat POST /api/cards dengan userId pemilik akun ini.
 */

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const GEMINI_TIMEOUT_MS = 45_000;

/** Model utama dulu, lalu cadangan bila model sebelumnya 404. */
const GEMINI_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"] as const;

/** Nama model yang berhasil dipakai, dilaporkan kembali ke layar Unggah. */
type GeminiFailureKind =
  /** 404 — model tidak ada; layak dicoba ke model berikutnya. */
  | "not_found"
  /** 429 — kuota/key gratisan habis untuk hari ini. */
  | "quota"
  /** 400/403 — key tidak valid atau tidak punya izin. */
  | "key_rejected"
  /** Materi diblokir filter keamanan Gemini. */
  | "blocked"
  /** Respons Gemini bukan JSON valid / tidak bisa dipakai. */
  | "invalid"
  /** Timeout, jaringan, atau status 5xx lain. */
  | "other";

interface GeminiParsed {
  extractedText?: unknown;
  lowConfidenceTerms?: unknown;
  proposedCards?: unknown;
}

type GeminiAttempt =
  | { ok: true; model: string; parsed: GeminiParsed }
  | { ok: false; kind: GeminiFailureKind; message: string };

const RESPONSE_SCHEMA = {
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

function buildPrompt(courseName: string, topic: string): string {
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

function sanitizeTerms(value: unknown): string[] {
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

function sanitizeProposedCards(value: unknown): ProposedCard[] {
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

/**
 * Ambil pesan asli yang ringkas dari body error Google (bentuk
 * `{ "error": { "code": ..., "message": "...", "status": "..." } }`).
 */
function upstreamMessage(detail: string): string {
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
 * Parse teks balasan Gemini menjadi objek JSON dengan toleransi:
 * buang pagar markdown ```json … ``` lalu, bila perlu, ambil blok
 * objek `{ … }` pertama hingga terakhir. Null bila tetap gagal.
 */
function parseGeminiJson(raw: string): GeminiParsed | null {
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

/** Satu panggilan generateContent ke sebuah model Gemini tertentu. */
async function callGeminiModel(
  model: string,
  apiKey: string,
  mimeType: string,
  base64Data: string,
  courseName: string,
  topic: string
): Promise<GeminiAttempt> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { inlineData: { mimeType, data: base64Data } },
                { text: buildPrompt(courseName, topic) },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
      }
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      const origin = upstreamMessage(detail);
      if (response.status === 404) {
        return {
          ok: false,
          kind: "not_found",
          message: `Model ${model} tidak tersedia (404): ${origin}`,
        };
      }
      if (response.status === 429) {
        return {
          ok: false,
          kind: "quota",
          message: `Kuota Gemini API habis (429): ${origin} — coba lagi nanti atau ganti key di menu Profil dan privasi.`,
        };
      }
      if (response.status === 400 || response.status === 403) {
        return {
          ok: false,
          kind: "key_rejected",
          message: `Gemini API Key ditolak (${response.status}): ${origin} — periksa key di menu Profil dan privasi.`,
        };
      }
      return {
        ok: false,
        kind: "other",
        message: `Gemini API gagal (${response.status}): ${origin}`,
      };
    }

    const data = (await response.json()) as {
      promptFeedback?: { blockReason?: unknown };
      candidates?: Array<{
        finishReason?: unknown;
        content?: { parts?: Array<{ text?: unknown }> };
      }>;
    };

    const blockReason = data?.promptFeedback?.blockReason;
    if (typeof blockReason === "string" && blockReason) {
      return {
        ok: false,
        kind: "blocked",
        message: `Materi diblokir filter keamanan Gemini (${blockReason}). Coba unggah bagian materi yang lain.`,
      };
    }

    const candidate = data?.candidates?.[0];
    const parts = candidate?.content?.parts;
    const text = Array.isArray(parts)
      ? parts
          .map((part) => (typeof part?.text === "string" ? part.text : ""))
          .join("")
          .trim()
      : "";

    if (!text) {
      const finishReason =
        typeof candidate?.finishReason === "string"
          ? candidate.finishReason
          : "";
      return {
        ok: false,
        kind: "invalid",
        message:
          finishReason && finishReason !== "STOP"
            ? `Gemini berhenti tanpa hasil (finishReason: ${finishReason}).`
            : "Gemini tidak mengembalikan teks yang bisa dibaca.",
      };
    }

    const parsed = parseGeminiJson(text);
    if (!parsed) {
      return {
        ok: false,
        kind: "invalid",
        message: "Respons Gemini bukan JSON yang valid.",
      };
    }
    return { ok: true, model, parsed };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "kesalahan tidak diketahui";
    if (error instanceof Error && error.name === "AbortError") {
      return {
        ok: false,
        kind: "other",
        message: `Permintaan ke ${model} melebihi ${Math.round(GEMINI_TIMEOUT_MS / 1000)} detik (timeout). Coba lagi atau gunakan file yang lebih ringkas.`,
      };
    }
    return {
      ok: false,
      kind: "other",
      message: `Koneksi ke Gemini gagal: ${message.slice(0, 180)}`,
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Jalankan rantai model: model utama dulu; hanya kegagalan 404
 * (model tidak tersedia) yang memicu percobaan ke model cadangan.
 * Kegagalan lain langsung dilaporkan apa adanya.
 */
async function extractWithGemini(
  apiKey: string,
  mimeType: string,
  base64Data: string,
  courseName: string,
  topic: string
): Promise<GeminiAttempt> {
  let last: GeminiAttempt | null = null;
  for (const model of GEMINI_MODELS) {
    const attempt = await callGeminiModel(
      model,
      apiKey,
      mimeType,
      base64Data,
      courseName,
      topic
    );
    if (attempt.ok) return attempt;
    last = attempt;
    if (attempt.kind !== "not_found") return attempt;
  }
  return (
    last ?? {
      ok: false,
      kind: "other",
      message: "Tidak ada model Gemini yang bisa dipakai.",
    }
  );
}

export async function POST(request: NextRequest) {
  // Gerbang sesi: hanya pengguna terautentikasi boleh memproses materi.
  const user = await getSessionUser(request);
  if (!user) {
    return NextResponse.json(
      { error: "Sesi tidak valid. Silakan masuk kembali." },
      { status: 401 }
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Body permintaan harus berupa multipart/form-data." },
      { status: 400 }
    );
  }

  const file = form.get("file");
  const courseName = String(form.get("courseName") ?? "").trim();
  const topic = String(form.get("topic") ?? "").trim();

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "File materi wajib dilampirkan." },
      { status: 400 }
    );
  }
  if (!topic) {
    return NextResponse.json(
      { error: "Topik atau bab wajib diisi." },
      { status: 400 }
    );
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "File kosong." }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "Ukuran file maksimal 20 MB." },
      { status: 413 }
    );
  }

  const isPdf =
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf");
  const isImage = file.type.startsWith("image/");
  if (!isPdf && !isImage) {
    return NextResponse.json(
      { error: "Format harus JPG, PNG, atau PDF." },
      { status: 415 }
    );
  }
  const mimeType = isPdf ? "application/pdf" : file.type || "image/jpeg";

  const apiKey =
    (request.headers.get("x-gemini-api-key") ?? "").trim().slice(0, 200) ||
    process.env.GEMINI_API_KEY ||
    "";

  // Mode simulasi HANYA bila API key kosong — alur aplikasi tetap bisa diuji.
  if (!apiKey) {
    return NextResponse.json({
      mode: "fallback",
      noteKind: "info",
      note: "Gemini API Key belum dipasang — hasil di bawah adalah contoh realistis agar alur tetap bisa diuji. Pasang key lewat menu Profil dan privasi (Gemini API Key) untuk membaca materi sungguhan.",
      ...buildFallbackContent(courseName, topic),
    });
  }

  // Key terpasang: panggil Gemini sungguhan (foto maupun PDF via inlineData).
  const base64Data = Buffer.from(await file.arrayBuffer()).toString("base64");
  const outcome = await extractWithGemini(
    apiKey,
    mimeType,
    base64Data,
    courseName || "Mata kuliah",
    topic
  );

  if (!outcome.ok) {
    // Tampilkan pesan error asli yang ringkas — tanpa simulasi.
    // Kuota habis (429) dipertahankan statusnya; sisanya 502 bad gateway.
    return NextResponse.json(
      { error: outcome.message },
      { status: outcome.kind === "quota" ? 429 : 502 }
    );
  }

  const parsed = outcome.parsed;
  const extractedText =
    typeof parsed.extractedText === "string" ? parsed.extractedText.trim() : "";
  const proposedCards = sanitizeProposedCards(parsed.proposedCards);

  if (!extractedText) {
    return NextResponse.json(
      {
        error:
          "Gemini berhasil dihubungi tetapi tidak mengembalikan teks OCR. Coba unggah ulang file yang lebih jelas atau perbesar resolusi foto.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    mode: "gemini",
    note:
      proposedCards.length === 0
        ? "Teks OCR berhasil dibaca, tetapi Gemini belum bisa menyusun kartu dari halaman ini. Kamu tetap bisa memakai teks di panel kiri, lalu coba konversi ulang atau perjelas topik."
        : null,
    noteKind: proposedCards.length === 0 ? "warning" : "info",
    modelUsed: outcome.model,
    extractedText,
    lowConfidenceTerms: sanitizeTerms(parsed.lowConfidenceTerms),
    proposedCards,
  });
}
