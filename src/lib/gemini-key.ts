/**
 * Penyimpanan Gemini API Key milik pengguna (AI 1 · Convert images to text).
 *
 * Key disimpan di localStorage perangkat (`memoloop_gemini_key`) supaya:
 * - tidak pernah dikirim atau disimpan di server MemoLoop kecuali sesaat
 *   sebagai header `x-gemini-api-key` saat konversi materi;
 * - pengguna memegang kendali penuh: bisa menyimpan, mengganti, atau
 *   menghapus kapan saja dari menu Profil dan privasi.
 */

export const GEMINI_KEY_STORAGE = "memoloop_gemini_key";

/** Batas wajar panjang kunci Google AI Studio. */
const MAX_KEY_LENGTH = 200;

function safeStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    // Mode privat / penyimpanan diblokir browser.
    return null;
  }
}

/** Baca key tersimpan (trimmed). Null bila belum ada atau tidak bisa diakses. */
export function readGeminiKey(): string | null {
  try {
    const value = safeStorage()?.getItem(GEMINI_KEY_STORAGE);
    if (!value) return null;
    const trimmed = value.trim();
    return trimmed ? trimmed.slice(0, MAX_KEY_LENGTH) : null;
  } catch {
    return null;
  }
}

/** Simpan (atau ganti) key di perangkat ini. */
export function saveGeminiKey(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    safeStorage()?.setItem(GEMINI_KEY_STORAGE, trimmed.slice(0, MAX_KEY_LENGTH));
    return true;
  } catch {
    return false;
  }
}

/** Hapus key dari perangkat ini. */
export function removeGeminiKey(): void {
  try {
    safeStorage()?.removeItem(GEMINI_KEY_STORAGE);
  } catch {
    /* abaikan — tidak ada key yang perlu dihapus */
  }
}
