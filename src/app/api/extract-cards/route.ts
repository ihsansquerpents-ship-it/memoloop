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
 * Bila key tersedia, materi dikirim ke Google Gemini (gemini-2.5-flash)
 * dengan structured JSON output untuk mengekstrak teks asli foto/PDF dan
 * menyusun daftar kartu tanya-jawab. Bila key belum dipasang atau
 * panggilan gagal (key tidak valid/kuota), endpoint tetap membalas 200
 * dengan respons simulasi realistis (mode fallback) agar aplikasi tetap
 * bisa diuji sampai tuntas — tanpa banner peringatan "Mode simulasi
 * aktif", melainkan info ringkas cara memasang key.
 *
 * Sejak fase multi-user: sesi pengguna aktif divalidasi lebih dulu —
 * permintaan tanpa sesi ditolak 401. Kartu terkonfirmasi lalu disimpan
 * lewat POST /api/cards dengan userId pemilik akun ini.
 */

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 45_000;

interface GeminiParsed {
  extractedText?: unknown;
  lowConfidenceTerms?: unknown;
  proposedCards?: unknown;
}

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
    "Baca materi kuliah pada lampiran ini dan keluarkan HANYA JSON sesuai skema yang diberikan.",
    "",
    "Aturan:",
    '1. "extractedText": salin seluruh teks materi dengan rapi dalam bahasa aslinya (utamakan Bahasa Indonesia). BUANG nomor halaman, header, footer, nama kampus/lembaga, dan tulisan yang tidak relevan. Pertahankan struktur berpoin bila ada.',
    '2. "lowConfidenceTerms": daftar 0-6 istilah teknis pada teks yang berpotensi salah baca OCR (mis. nama ilmiah, simbol rumus, istilah asing). Hanya istilah yang benar-benar muncul di extractedText.',
    '3. "proposedCards": 3-6 pasangan tanya-jawab inti dalam Bahasa Indonesia untuk flashcard. Pertanyaan spesifik, jawaban ringkas maksimal 2 kalimat. Set "needsCheck": true hanya bila jawaban masih bersifat perkiraan atau kurang pasti.',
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

async function callGemini(
  apiKey: string,
  mimeType: string,
  base64Data: string,
  courseName: string,
  topic: string
): Promise<GeminiParsed> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { inline_data: { mime_type: mimeType, data: base64Data } },
                { text: buildPrompt(courseName, topic) },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      }
    );
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Gemini API ${response.status}: ${detail.slice(0, 140)}`);
    }
    const data = await response.json();
    const text: unknown = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== "string" || !text.trim()) {
      throw new Error("Gemini tidak mengembalikan teks yang bisa dibaca.");
    }
    return JSON.parse(text) as GeminiParsed;
  } finally {
    clearTimeout(timeout);
  }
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
    process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const base64Data = Buffer.from(await file.arrayBuffer()).toString(
        "base64"
      );
      const parsed = await callGemini(
        apiKey,
        mimeType,
        base64Data,
        courseName || "Mata kuliah",
        topic
      );
      const extractedText =
        typeof parsed.extractedText === "string"
          ? parsed.extractedText.trim()
          : "";
      const proposedCards = sanitizeProposedCards(parsed.proposedCards);
      if (extractedText && proposedCards.length > 0) {
        return NextResponse.json({
          mode: "gemini",
          note: null,
          noteKind: "info",
          extractedText,
          lowConfidenceTerms: sanitizeTerms(parsed.lowConfidenceTerms),
          proposedCards,
        });
      }
      throw new Error("hasil Gemini tidak lengkap atau tidak valid");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "kesalahan tidak diketahui";
      return NextResponse.json({
        mode: "fallback",
        noteKind: "warning",
        note: `Panggilan Gemini API gagal (${message.slice(0, 160)}). Respons simulasi dipakai agar alur tetap berjalan. Periksa key kamu di menu Profil dan privasi.`,
        ...buildFallbackContent(courseName, topic),
      });
    }
  }

  return NextResponse.json({
    mode: "fallback",
    noteKind: "info",
    note: "Gemini API Key belum dipasang — hasil di bawah adalah contoh realistis agar alur tetap bisa diuji. Pasang key lewat menu Profil dan privasi (Gemini API Key) untuk membaca materi sungguhan.",
    ...buildFallbackContent(courseName, topic),
  });
}
