/**
 * AI 1 · Convert images to text — panggilan Gemini LANGSUNG dari browser.
 *
 * Alasan: beberapa jaringan server (termasuk VPS/cloud) mendapat error
 * "User location is not supported for the API use" dari Google Gemini.
 * Dengan memanggil REST API Gemini dari browser pengguna, permintaan keluar
 * memakai IP pengguna sendiri sehingga jalur ini lolos, sementara Gemini API
 * Key tidak pernah menyentuh server MemoLoop.
 *
 * Alur:
 * 1. `fileToBase64` — baca File (JPG/PNG/PDF) memakai FileReader.
 * 2. `extractCardsInBrowser` — POST ke
 *    https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=…
 *    dengan fallback otomatis ke `gemini-3.5-flash-lite` bila model utama
 *    404 (tidak tersedia), 503 (server padat), atau 429 (rate limit) —
 *    lengkap dengan jeda ~1,5 detik dan keterangan loading pindah model.
 * 3. Payload berisi `inlineData` (mimeType + base64) plus prompt yang
 *    memaksa balasan JSON murni: extractedText, lowConfidenceTerms,
 *    proposedCards.
 * 4. Hasil dikembalikan dalam bentuk ExtractCardsResponse siap pakai untuk
 *    panel "Hasil konversi" dan "Kartu yang diusulkan" tanpa melewati
 *    /api/extract-cards. Kegagalan dilempar sebagai Error dengan pesan
 *    ringkas berbahasa Indonesia.
 */

import type { ExtractCardsResponse } from "./extraction";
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
  type GeminiFailureKind,
  type GeminiParsed,
} from "./gemini-extract";

const BROWSER_TIMEOUT_MS = 45_000;

/**
 * Baca `File` menjadi base64 murni memakai FileReader (tanpa Node Buffer).
 * `mimeType` dipakai untuk payload inlineData dan harus sudah divalidasi
 * pemanggil (image/* atau application/pdf).
 */
export function fileToBase64(
  file: File,
  mimeType: string
): Promise<{ mimeType: string; data: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new Error("Gagal membaca file di perangkat ini."));
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      const commaIndex = dataUrl.indexOf(",");
      if (!dataUrl.startsWith("data:") || commaIndex < 0) {
        reject(new Error("Gagal mengubah file menjadi base64."));
        return;
      }
      resolve({
        mimeType,
        data: dataUrl.slice(commaIndex + 1),
      });
    };
    reader.readAsDataURL(file);
  });
}

type ModelOutcome =
  | { ok: true; model: string; parsed: GeminiParsed }
  | { ok: false; failure: GeminiFailure };

/** Satu panggilan generateContent ke sebuah model Gemini tertentu. */
async function callGeminiModelInBrowser(
  model: string,
  apiKey: string,
  mimeType: string,
  base64Data: string,
  courseName: string,
  topic: string
): Promise<ModelOutcome> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), BROWSER_TIMEOUT_MS);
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
          message: `Permintaan ke ${model} melebihi ${Math.round(BROWSER_TIMEOUT_MS / 1000)} detik (timeout). Coba lagi atau gunakan file yang lebih ringkas.`,
        },
      };
    }
    const message =
      error instanceof Error ? error.message : "kesalahan tidak diketahui";
    return {
      ok: false,
      failure: {
        kind: "other",
        message: `Koneksi ke Gemini gagal dari perangkatmu: ${message.slice(0, 180)}`,
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Jalankan rantai model di browser: model utama dulu; kegagalan 404 (model
 * tidak tersedia), 503 (server padat), atau 429 (rate limit) memicu jeda
 * singkat lalu percobaan otomatis ke model cadangan — konversi tetap
 * selesai dalam satu klik. Kegagalan lain langsung dilaporkan apa adanya
 * dengan pesan ringkas.
 *
 * `onSwitching` dipanggil tepat sebelum mencoba model cadangan supaya UI
 * bisa menampilkan keterangan loading "Model utama sedang padat, beralih
 * ke model cadangan...".
 */
export async function extractCardsInBrowser(
  apiKey: string,
  mimeType: string,
  base64Data: string,
  courseName: string,
  topic: string,
  onSwitching?: (notice: string) => void
): Promise<ExtractCardsResponse> {
  let lastFailureMessage: string | null = null;
  let lastFailureKind: GeminiFailureKind | null = null;

  for (let index = 0; index < GEMINI_MODELS.length; index += 1) {
    const model = GEMINI_MODELS[index];

    if (index > 0) {
      // Kabari UI bahwa sedang beralih model, lalu beri jeda singkat agar
      // server yang padat sempat mereda sebelum model cadangan dicoba.
      onSwitching?.(
        lastFailureKind === "not_found"
          ? "Model utama tidak tersedia, beralih ke model cadangan..."
          : "Model utama sedang padat, beralih ke model cadangan..."
      );
      await sleep(MODEL_SWITCH_DELAY_MS);
    }

    const outcome = await callGeminiModelInBrowser(
      model,
      apiKey,
      mimeType,
      base64Data,
      courseName,
      topic
    );

    if (outcome.ok) {
      const extractedText =
        typeof outcome.parsed.extractedText === "string"
          ? outcome.parsed.extractedText.trim()
          : "";
      const proposedCards = sanitizeGeminiCards(outcome.parsed.proposedCards);

      if (!extractedText) {
        throw new Error(
          "Gemini berhasil dihubungi tetapi tidak mengembalikan teks OCR. Coba unggah ulang file yang lebih jelas atau perbesar resolusi foto."
        );
      }

      return {
        mode: "gemini",
        note:
          proposedCards.length === 0
            ? "Teks OCR berhasil dibaca, tetapi Gemini belum bisa menyusun kartu dari halaman ini. Kamu tetap bisa memakai teks di panel kiri, lalu coba konversi ulang atau perjelas topik."
            : null,
        noteKind: proposedCards.length === 0 ? "warning" : "info",
        modelUsed: outcome.model,
        extractedText,
        lowConfidenceTerms: sanitizeGeminiTerms(outcome.parsed.lowConfidenceTerms),
        proposedCards,
      };
    }

    lastFailureMessage = outcome.failure.message;
    lastFailureKind = outcome.failure.kind;
    if (!shouldSwitchModel(outcome.failure.kind)) {
      throw new Error(outcome.failure.message);
    }
  }

  throw new Error(
    lastFailureMessage ?? "Tidak ada model Gemini yang bisa dipakai."
  );
}
