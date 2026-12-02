"use client";

import { create } from "zustand";
import { v4 as uuidv4 } from "uuid";

import { addDaysISO, daysBetweenISO, todayISO } from "./dates";
import { computeNextInterval } from "./spaced-repetition";
import type {
  Course,
  Flashcard,
  Rating,
  RecommendationDecision,
  ReviewLog,
  UserProfile,
} from "./types";

export interface RecommendationState {
  /** Tanggal pembuatan keputusan (YYYY-MM-DD) — direset berganti hari. */
  date: string;
  decisions: Record<string, RecommendationDecision>;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export type StoreStatus = "loading" | "ready" | "error";

const SYNC_ERROR_MESSAGE =
  "Perubahan gagal tersimpan ke server. Periksa koneksi, lalu muat ulang halaman bila data belum sinkron.";

const DEFAULT_PROFILE: UserProfile = {
  name: "Mahasiswa",
  dailyTarget: 20,
  reminderActive: true,
  reminderTime: "19:30",
};

async function postJson(path: string, body: unknown, method = "POST") {
  return fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** Terapkan dataset penuh dari server ke state lokal. */
function applyDataPayload(
  payload: {
    user?: AuthUser;
    profile?: UserProfile;
    courses?: Course[];
    cards?: Flashcard[];
    logs?: ReviewLog[];
  },
  set: (partial: Partial<MemoLoopStore>) => void
) {
  set({
    ...(payload.user ? { user: payload.user } : {}),
    ...(payload.profile ? { profile: payload.profile } : {}),
    ...(payload.courses ? { courses: payload.courses } : {}),
    ...(payload.cards ? { cards: payload.cards } : {}),
    ...(payload.logs ? { logs: payload.logs } : {}),
  });
}

interface MemoLoopStore {
  status: StoreStatus;
  user: AuthUser | null;
  profile: UserProfile;
  courses: Course[];
  cards: Flashcard[];
  logs: ReviewLog[];
  recommendationState: RecommendationState;
  /** Pesan galat sinkronisasi terakhir — ditampilkan sebagai toast. */
  lastSyncError: string | null;

  bootstrap: () => Promise<void>;
  clearSyncError: () => void;
  syncRecommendationDate: () => void;

  updateProfile: (patch: Partial<UserProfile>) => void;
  updateCourse: (id: string, patch: Partial<Course>) => void;
  /** Tambah mata kuliah lewat server; bila nama sudah ada, kembalikan yang lama. */
  addCourse: (name: string, examDate?: string) => Promise<Course>;
  deleteCardsOfCourse: (courseId: string) => void;

  updateCard: (id: string, patch: Partial<Flashcard>) => void;
  deleteCard: (id: string) => void;
  /** Simpan kartu terkonfirmasi ke server, lalu masukkan hasilnya ke state. */
  addCards: (
    newCards: Array<Omit<Flashcard, "id" | "createdAt">>
  ) => Promise<Flashcard[]>;

  recordReview: (
    cardId: string,
    rating: Rating,
    responseSeconds: number,
    /** Interval kustom pilihan pengguna (Fase 3): bila diisi, menggantikan
     *  saran AI 2 untuk penilaian selain "Lagi". Log tetap jujur mencatat
     *  interval yang benar-benar diterapkan. */
    manualIntervalDays?: number
  ) => void;

  setRecommendationDecision: (id: string, decision: RecommendationDecision) => void;

  /** Hapus seluruh riwayat belajar (log + statistik kartu). */
  resetProgress: () => Promise<boolean>;
  /** Muat 2 mata kuliah contoh + kartu jatuh tempo ke akun kosong. */
  loadDemoMaterial: () => Promise<boolean>;
  /** Hapus akun beserta seluruh datanya secara permanen. */
  deleteAccount: () => Promise<boolean>;
}

export const useMemoLoopStore = create<MemoLoopStore>()((set, get) => ({
  status: "loading",
  user: null,
  profile: DEFAULT_PROFILE,
  courses: [],
  cards: [],
  logs: [],
  recommendationState: { date: todayISO(), decisions: {} },
  lastSyncError: null,

  bootstrap: async () => {
    if (get().status === "ready") return;
    try {
      const response = await fetch("/api/data", { cache: "no-store" });
      if (response.status === 401) {
        // Middleware biasanya sudah mencegat; ini jaring pengaman.
        window.location.href = "/login";
        return;
      }
      if (!response.ok) throw new Error("GAGAL_MEMUAT");
      const data = await response.json();

      // Bersihkan sisa data localStorage versi pra-multi-user bila ada.
      try {
        window.localStorage.removeItem("memoloop-data-v1");
      } catch {
        /* abaikan */
      }

      set({
        user: data.user ?? null,
        profile: data.profile ?? DEFAULT_PROFILE,
        courses: data.courses ?? [],
        cards: data.cards ?? [],
        logs: data.logs ?? [],
        recommendationState: { date: todayISO(), decisions: {} },
        status: "ready",
        lastSyncError: null,
      });
    } catch {
      set({ status: "error" });
    }
  },

  clearSyncError: () => set({ lastSyncError: null }),

  syncRecommendationDate: () => {
    const today = todayISO();
    if (get().recommendationState.date !== today) {
      set({ recommendationState: { date: today, decisions: {} } });
    }
  },

  updateProfile: (patch) => {
    set((state) => ({ profile: { ...state.profile, ...patch } }));
    void (async () => {
      try {
        const response = await postJson("/api/profile", patch, "PATCH");
        if (!response.ok) throw new Error();
        const data = await response.json();
        set({ profile: data.profile });
      } catch {
        set({ lastSyncError: SYNC_ERROR_MESSAGE });
      }
    })();
  },

  updateCourse: (id, patch) => {
    set((state) => ({
      courses: state.courses.map((course) =>
        course.id === id ? { ...course, ...patch } : course
      ),
    }));
    void (async () => {
      try {
        const response = await postJson(`/api/courses/${id}`, patch, "PATCH");
        if (!response.ok) throw new Error();
        const data = await response.json();
        set((state) => ({
          courses: state.courses.map((course) =>
            course.id === id ? data.course : course
          ),
        }));
      } catch {
        set({ lastSyncError: SYNC_ERROR_MESSAGE });
      }
    })();
  },

  addCourse: async (name, examDate) => {
    const trimmed = name.trim();
    const response = await postJson("/api/courses", {
      name: trimmed,
      examDate: examDate || "",
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.course) {
      throw new Error(data?.error ?? "Gagal menambah mata kuliah.");
    }
    const course = data.course as Course;
    set((state) => {
      const exists = state.courses.some((c) => c.id === course.id);
      return {
        courses: exists
          ? state.courses.map((c) => (c.id === course.id ? course : c))
          : [...state.courses, course],
      };
    });
    return course;
  },

  deleteCardsOfCourse: (courseId) => {
    set((state) => ({
      cards: state.cards.filter((card) => card.courseId !== courseId),
      logs: state.logs.filter((log) => {
        const card = state.cards.find((c) => c.id === log.cardId);
        return card ? card.courseId !== courseId : true;
      }),
    }));
    void (async () => {
      try {
        const response = await fetch(`/api/courses/${courseId}/cards`, {
          method: "DELETE",
        });
        if (!response.ok) throw new Error();
      } catch {
        set({ lastSyncError: SYNC_ERROR_MESSAGE });
      }
    })();
  },

  updateCard: (id, patch) => {
    set((state) => ({
      cards: state.cards.map((card) =>
        card.id === id ? { ...card, ...patch } : card
      ),
    }));
    // Kirim hanya field yang dikenali server.
    const allowed = [
      "question",
      "answer",
      "topic",
      "needsCheck",
      "intervalDays",
      "nextReviewDate",
      "correctCount",
      "wrongCount",
      "lastResponseSeconds",
    ] as const;
    const payload: Record<string, unknown> = {};
    for (const key of allowed) {
      if (key in patch) payload[key] = patch[key as keyof Flashcard];
    }
    if (Object.keys(payload).length === 0) return;
    void (async () => {
      try {
        const response = await postJson(`/api/cards/${id}`, payload, "PATCH");
        if (!response.ok) throw new Error();
        const data = await response.json();
        set((state) => ({
          cards: state.cards.map((card) =>
            card.id === id ? data.card : card
          ),
        }));
      } catch {
        set({ lastSyncError: SYNC_ERROR_MESSAGE });
      }
    })();
  },

  deleteCard: (id) => {
    set((state) => ({
      cards: state.cards.filter((card) => card.id !== id),
      logs: state.logs.filter((log) => log.cardId !== id),
    }));
    void (async () => {
      try {
        const response = await fetch(`/api/cards/${id}`, { method: "DELETE" });
        if (!response.ok) throw new Error();
      } catch {
        set({ lastSyncError: SYNC_ERROR_MESSAGE });
      }
    })();
  },

  addCards: async (newCards) => {
    if (newCards.length === 0) return [];
    // Kartu dikelompokkan per courseId+topic agar satu permintaan per grup.
    const groups = new Map<string, Array<Omit<Flashcard, "id" | "createdAt">>>();
    for (const card of newCards) {
      const key = `${card.courseId}::${card.topic}`;
      const list = groups.get(key) ?? [];
      list.push(card);
      groups.set(key, list);
    }

    const created: Flashcard[] = [];
    for (const [key, list] of groups) {
      const [courseId, topic] = key.split("::");
      const response = await postJson("/api/cards", {
        courseId,
        topic,
        cards: list.map((card) => ({
          question: card.question,
          answer: card.answer,
          needsCheck: card.needsCheck,
        })),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(data?.cards)) {
        throw new Error(data?.error ?? "Gagal menyimpan kartu.");
      }
      created.push(...(data.cards as Flashcard[]));
    }

    set((state) => ({ cards: [...created, ...state.cards] }));
    return created;
  },

  recordReview: (cardId, rating, responseSeconds, manualIntervalDays) => {
    const state = get();
    const card = state.cards.find((c) => c.id === cardId);
    if (!card) return;

    const course = state.courses.find((c) => c.id === card.courseId);
    const daysToExam = course ? daysBetweenISO(todayISO(), course.examDate) : null;
    const suggested = computeNextInterval(card.intervalDays, rating, daysToExam);
    // Interval manual hanya berlaku untuk penilaian selain "Lagi" —
    // "Lagi" selalu mereset ke 1 hari sesuai aturan tangga interval.
    const intervalAfter =
      rating !== "Lagi" &&
      manualIntervalDays !== undefined &&
      manualIntervalDays > 0
        ? manualIntervalDays
        : suggested;
    const isCorrect = rating === "Baik" || rating === "Mudah";

    const tempLogId = `temp-log-${uuidv4()}`;
    const optimisticLog: ReviewLog = {
      id: tempLogId,
      cardId,
      reviewedAt: new Date().toISOString(),
      rating,
      responseSeconds,
      intervalBefore: card.intervalDays,
      intervalAfter,
    };

    set((current) => ({
      logs: [optimisticLog, ...current.logs],
      cards: current.cards.map((c) =>
        c.id === cardId
          ? {
              ...c,
              intervalDays: intervalAfter,
              nextReviewDate: addDaysISO(todayISO(), intervalAfter),
              correctCount: isCorrect ? c.correctCount + 1 : c.correctCount,
              wrongCount: rating === "Lagi" ? c.wrongCount + 1 : c.wrongCount,
              needsCheck: rating === "Lagi" ? true : c.needsCheck,
              lastResponseSeconds: responseSeconds,
            }
          : c
      ),
    }));

    // Sinkron ke server: server menghitung ulang interval (AI 2) dan
    // mengembalikan kartu + log resmi — keduanya menggantikan versi
    // optimistis agar state klien tetap otoritatif.
    void (async () => {
      try {
        const response = await postJson("/api/reviews", {
          cardId,
          rating,
          responseSeconds,
          manualIntervalDays:
            rating !== "Lagi" && manualIntervalDays !== undefined
              ? manualIntervalDays
              : null,
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        set((current) => ({
          cards: current.cards.map((c) =>
            c.id === data.card.id ? data.card : c
          ),
          logs: [
            data.log,
            ...current.logs.filter((log) => log.id !== tempLogId),
          ],
        }));
      } catch {
        set({ lastSyncError: SYNC_ERROR_MESSAGE });
      }
    })();
  },

  setRecommendationDecision: (id, decision) =>
    set((state) => ({
      recommendationState: {
        date: state.recommendationState.date || todayISO(),
        decisions: { ...state.recommendationState.decisions, [id]: decision },
      },
    })),

  resetProgress: async () => {
    try {
      const response = await postJson("/api/reset-progress", {});
      if (!response.ok) throw new Error();
      const data = await response.json();
      applyDataPayload(data, set);
      set({
        recommendationState: { date: todayISO(), decisions: {} },
        lastSyncError: null,
      });
      return true;
    } catch {
      set({ lastSyncError: SYNC_ERROR_MESSAGE });
      return false;
    }
  },

  loadDemoMaterial: async () => {
    try {
      const response = await postJson("/api/seed-demo", {});
      if (!response.ok) throw new Error();
      const data = await response.json();
      applyDataPayload(data, set);
      return true;
    } catch {
      set({ lastSyncError: SYNC_ERROR_MESSAGE });
      return false;
    }
  },

  deleteAccount: async () => {
    try {
      const response = await fetch("/api/account", { method: "DELETE" });
      if (!response.ok) throw new Error();
      return true;
    } catch {
      set({ lastSyncError: SYNC_ERROR_MESSAGE });
      return false;
    }
  },
}));
