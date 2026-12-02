import { NextRequest, NextResponse } from "next/server";

import { buildFallbackContent } from "@/lib/fallback-content";
import { getSessionUser } from "@/lib/server/session";
import {
  buildGeminiPrompt,
  classifyGeminiStatus,
  GEMINI_API_BASE,
  GEMINI_MODELS,
  GEMINI_RESPONSE_SCHEMA,
  MODEL_SWITCH_DELAY_MS,
  parseGeminiJson,
  readGeminiCandidate,
  sanitizeGeminiCards,
  sanitizeGeminiTerms,
  shouldSwitchModel,
  sleep,
  type GeminiFailure,
  type GeminiParsed,
} from "@/lib/gemini-extract";

/**
 * Fase 2 · Unggah — POST /api/extract-cards (jalur server).
 *
 * CATATAN: bila pengguna memasang Gemini API Key sendiri (localStorage
 * `memoloop_gemini_key`), layar Unggah TIDAK lagi lewat route ini — AI 1
 * dipanggil langsung dari browser ke Google Gemini memakai IP pengguna
 * untuk menghindari error "User location is not supported for the API use"
 * pada jaringan server. Route ini tetap dipakai untuk:
 * 1. Mode simulasi ketika key belum dipasang — respons contoh realistis
 *    agar alur aplikasi tetap bisa diuji tanpa layar kosong.
 * 2. Cadangan pemanggilan Gemini dari server bila `process.env.GEMINI_API_KEY`
 *    terpasang oleh operator.
 *
 * Sesi pengguna aktif divalidasi lebih dulu — permintaan tanpa sesi ditolak
 * 401. Rantai model Gemini: `gemini-3.8-flash` utama, fallback otomatis ke
 * `gemini-3.5-flash-lite` bila 404 (model tidak tersedia), 503 (server
 * padat), atau 429 (rate limit) — dengan jeda ~1,5 detik antar percobaan.
 * Kegagalan lain (400/403 key ditolak) dilaporkan apa adanya dengan pesan
 * ringkas tanpa simulasi.
 */

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const GEMINI_TIMEOUT_MS = 45_000;

type GeminiAttempt =
  | { ok: true; model: string; parsed: GeminiParsed }
  | { ok: false; failure: GeminiFailure };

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
      `${GEMINI_API_BASE}/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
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
                { text: buildGeminiPrompt(courseName, topic) },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: GEMINI_RESPONSE_SCHEMA,
          },
        }),
      }
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return {
        ok: false,
        failure: classifyGeminiStatus(response.status, detail, model),
      };
    }

    const data = (await response.json()) as Parameters<
      typeof readGeminiCandidate
    >[0];
    const candidate = readGeminiCandidate(data);

    if (candidate.blockReason) {
      return {
        ok: false,
        failure: {
          kind: "blocked",
          message: `Materi diblokir filter keamanan Gemini (${candidate.blockReason}). Coba unggah bagian materi yang lain.`,
        },
      };
    }
    if (!candidate.text) {
      return {
        ok: false,
        failure: {
          kind: "invalid",
          message:
            candidate.finishReason && candidate.finishReason !== "STOP"
              ? `Gemini berhenti tanpa hasil (finishReason: ${candidate.finishReason}).`
              : "Gemini tidak mengembalikan teks yang bisa dibaca.",
        },
      };
    }

    const parsed = parseGeminiJson(candidate.text);
    if (!parsed) {
      return {
        ok: false,
        failure: {
          kind: "invalid",
          message: "Respons Gemini bukan JSON yang valid.",
        },
      };
    }
    return { ok: true, model, parsed };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return {
        ok: false,
        failure: {
          kind: "other",
          message: `Permintaan ke ${model} melebihi ${Math.round(GEMINI_TIMEOUT_MS / 1000)} detik (timeout). Coba lagi atau gunakan file yang lebih ringkas.`,
        },
      };
    }
    const message =
      error instanceof Error ? error.message : "kesalahan tidak diketahui";
    return {
      ok: false,
      failure: {
        kind: "other",
        message: `Koneksi ke Gemini gagal: ${message.slice(0, 180)}`,
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Jalankan rantai model: model utama dulu; kegagalan 404, 503, atau 429
 * memicu jeda singkat lalu percobaan ke model cadangan. Kegagalan lain
 * langsung dilaporkan apa adanya.
 */
async function extractWithGemini(
  apiKey: string,
  mimeType: string,
  base64Data: string,
  courseName: string,
  topic: string
): Promise<GeminiAttempt> {
  let last: GeminiAttempt | null = null;
  for (let index = 0; index < GEMINI_MODELS.length; index += 1) {
    const model = GEMINI_MODELS[index];

    if (index > 0) {
      await sleep(MODEL_SWITCH_DELAY_MS);
    }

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
    if (!shouldSwitchModel(attempt.failure.kind)) return attempt;
  }
  return (
    last ?? {
      ok: false,
      failure: {
        kind: "other",
        message: "Tidak ada model Gemini yang bisa dipakai.",
      },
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

  // Key terpasang di server: panggil Gemini sungguhan (foto maupun PDF).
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
    // Status upstream yang bermakna dipertahankan (429 kuota, 503 padat);
    // sisanya 502 bad gateway.
    const status =
      outcome.failure.kind === "quota"
        ? 429
        : outcome.failure.kind === "overloaded"
          ? 503
          : 502;
    return NextResponse.json({ error: outcome.failure.message }, { status });
  }

  const parsed = outcome.parsed;
  const extractedText =
    typeof parsed.extractedText === "string" ? parsed.extractedText.trim() : "";
  const proposedCards = sanitizeGeminiCards(parsed.proposedCards);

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
    lowConfidenceTerms: sanitizeGeminiTerms(parsed.lowConfidenceTerms),
    proposedCards,
  });
}
