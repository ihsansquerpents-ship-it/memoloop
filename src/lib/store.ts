"use client";

import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";
import { v4 as uuidv4 } from "uuid";

import { addDaysISO, daysBetweenISO, todayISO } from "./dates";
import { createSeedData } from "./seed";
import { computeNextInterval } from "./spaced-repetition";
import type {
  Course,
  Flashcard,
  Rating,
  RecommendationDecision,
  ReviewLog,
  UserProfile,
} from "./types";

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

export interface RecommendationState {
  /** Tanggal pembuatan keputusan (YYYY-MM-DD) — direset berganti hari. */
  date: string;
  decisions: Record<string, RecommendationDecision>;
}

interface MemoLoopStore {
  hasHydrated: boolean;
  profile: UserProfile;
  courses: Course[];
  cards: Flashcard[];
  logs: ReviewLog[];
  recommendationState: RecommendationState;

  setHasHydrated: (value: boolean) => void;
  /** Reset keputusan rekomendasi bila tanggal berganti. */
  syncRecommendationDate: () => void;

  updateProfile: (patch: Partial<UserProfile>) => void;
  updateCourse: (id: string, patch: Partial<Course>) => void;
  /** Tambah mata kuliah baru; bila nama sudah ada, kembalikan yang lama. */
  addCourse: (name: string, examDate?: string) => Course;
  deleteCardsOfCourse: (courseId: string) => void;

  updateCard: (id: string, patch: Partial<Flashcard>) => void;
  deleteCard: (id: string) => void;
  addCards: (newCards: Array<Omit<Flashcard, "id" | "createdAt">>) => void;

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

  /** Kembalikan seluruh data ke contoh awal. */
  resetAllData: () => void;
}

const seed = createSeedData();

export const useMemoLoopStore = create<MemoLoopStore>()(
  persist(
    (set, get) => ({
      hasHydrated: false,
      profile: seed.profile,
      courses: seed.courses,
      cards: seed.cards,
      logs: seed.logs,
      recommendationState: { date: todayISO(), decisions: {} },

      setHasHydrated: (value) => set({ hasHydrated: value }),

      syncRecommendationDate: () => {
        const today = todayISO();
        if (get().recommendationState.date !== today) {
          set({ recommendationState: { date: today, decisions: {} } });
        }
      },

      updateProfile: (patch) =>
        set((state) => ({ profile: { ...state.profile, ...patch } })),

      updateCourse: (id, patch) =>
        set((state) => ({
          courses: state.courses.map((course) =>
            course.id === id ? { ...course, ...patch } : course
          ),
        })),

      addCourse: (name, examDate) => {
        const trimmed = name.trim();
        const existing = get().courses.find(
          (course) => course.name.toLowerCase() === trimmed.toLowerCase()
        );
        if (existing) {
          if (examDate && examDate !== existing.examDate) {
            set((state) => ({
              courses: state.courses.map((course) =>
                course.id === existing.id ? { ...course, examDate } : course
              ),
            }));
            return { ...existing, examDate };
          }
          return existing;
        }
        const course: Course = {
          id: `course-${uuidv4()}`,
          name: trimmed,
          examDate: examDate ?? "",
        };
        set((state) => ({ courses: [...state.courses, course] }));
        return course;
      },

      deleteCardsOfCourse: (courseId) =>
        set((state) => ({
          cards: state.cards.filter((card) => card.courseId !== courseId),
          logs: state.logs.filter((log) => {
            const card = state.cards.find((c) => c.id === log.cardId);
            return card ? card.courseId !== courseId : true;
          }),
        })),

      updateCard: (id, patch) =>
        set((state) => ({
          cards: state.cards.map((card) => (card.id === id ? { ...card, ...patch } : card)),
        })),

      deleteCard: (id) =>
        set((state) => ({
          cards: state.cards.filter((card) => card.id !== id),
          logs: state.logs.filter((log) => log.cardId !== id),
        })),

      addCards: (newCards) =>
        set((state) => ({
          cards: [
            ...newCards.map((card) => ({
              ...card,
              id: `card-${uuidv4()}`,
              createdAt: new Date().toISOString(),
            })),
            ...state.cards,
          ],
        })),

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

        const log: ReviewLog = {
          id: `log-${uuidv4()}`,
          cardId,
          reviewedAt: new Date().toISOString(),
          rating,
          responseSeconds,
          intervalBefore: card.intervalDays,
          intervalAfter,
        };

        set((current) => ({
          logs: [log, ...current.logs],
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
      },

      setRecommendationDecision: (id, decision) =>
        set((state) => ({
          recommendationState: {
            date: state.recommendationState.date || todayISO(),
            decisions: { ...state.recommendationState.decisions, [id]: decision },
          },
        })),

      resetAllData: () =>
        set({
          ...createSeedData(),
          recommendationState: { date: todayISO(), decisions: {} },
        }),
    }),
    {
      name: "memoloop-data-v1",
      storage: createJSONStorage(() =>
        typeof window !== "undefined" ? window.localStorage : noopStorage
      ),
      partialize: (state) => ({
        profile: state.profile,
        courses: state.courses,
        cards: state.cards,
        logs: state.logs,
        recommendationState: state.recommendationState,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
