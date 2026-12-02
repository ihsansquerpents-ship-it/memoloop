"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ListChecks, LogOut, Play, Sparkles } from "lucide-react";

import { ActiveCardSession } from "@/components/memoloop/review/active-card-session";
import { SessionSummary } from "@/components/memoloop/review/session-summary";
import { AIBadge } from "@/components/memoloop/ai-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { daysBetweenISO, todayISO } from "@/lib/dates";
import {
  type SessionReviewResult,
  estimateRemainingMinutes,
} from "@/lib/review-session";
import { buildDueQueue } from "@/lib/stats";
import { useMemoLoopStore } from "@/lib/store";
import type { Flashcard, SessionIntent, TabKey } from "@/lib/types";

type SessionPhase = "pratinjau" | "berlangsung" | "selesai";

export function ReviewScreen({
  onNavigate,
  intent,
  onConsumeIntent,
}: {
  onNavigate: (tab: TabKey) => void;
  /** Sesi terfilter dari rekomendasi AI 3 / tombol Beranda — otomatis dimulai. */
  intent?: SessionIntent | null;
  onConsumeIntent?: () => void;
}) {
  const { toast } = useToast();
  const courses = useMemoLoopStore((s) => s.courses);
  const cards = useMemoLoopStore((s) => s.cards);
  const profile = useMemoLoopStore((s) => s.profile);

  /** Snapshot ID kartu sesi — diambil saat sesi dimulai. Bila ReviewScreen
   *  dipasang dengan niat sesi dari Beranda (rekomendasi AI 3 / tombol
   *  "Mulai tinjau hari ini"), sesi dimulai otomatis lewat initializer
   *  ini — tanpa setState sinkron di dalam efek. */
  const [sessionIds, setSessionIds] = useState<string[]>(() => {
    if (!intent) return [];
    const allCards = useMemoLoopStore.getState().cards;
    return intent.cardIds.filter((id) => allCards.some((card) => card.id === id));
  });
  const [sessionIndex, setSessionIndex] = useState(0);
  const [results, setResults] = useState<SessionReviewResult[]>([]);
  /** Label sumber sesi (rekomendasi AI 3 / kartu jatuh tempo). */
  const [sessionLabel, setSessionLabel] = useState<string | null>(() =>
    intent && sessionIds.length > 0 ? intent.label : null
  );
  const [phase, setPhase] = useState<SessionPhase>(() =>
    sessionIds.length > 0 ? "berlangsung" : "pratinjau"
  );

  const today = todayISO();
  const queue = useMemo(
    () => buildDueQueue(courses, cards, today),
    [courses, cards, today]
  );

  /** Kartu sesi dibaca langsung dari store agar hasil edit langsung terlihat. */
  const sessionCards = useMemo(
    () =>
      sessionIds
        .map((id) => cards.find((card) => card.id === id))
        .filter((card): card is Flashcard => Boolean(card)),
    [sessionIds, cards]
  );
  const currentCard =
    phase === "berlangsung" ? sessionCards[sessionIndex] : undefined;
  const currentCourse = currentCard
    ? courses.find((course) => course.id === currentCard.courseId)
    : undefined;
  const courseName = currentCourse?.name ?? "Mata kuliah";
  const daysToExam = useMemo(() => {
    if (!currentCourse || !currentCourse.examDate) return null;
    return daysBetweenISO(today, currentCourse.examDate);
  }, [currentCourse, today]);

  const startSession = () => {
    const limit = Math.max(1, profile.dailyTarget);
    const ids = queue.slice(0, limit).map((item) => item.card.id);
    if (ids.length === 0) return;
    setSessionIds(ids);
    setSessionIndex(0);
    setResults([]);
    setSessionLabel(null);
    setPhase("berlangsung");
    toast({
      title: "Sesi dimulai",
      description: `${ids.length} kartu menunggu. Selamat belajar!`,
    });
  };

  /** Sesi terfilter dari rekomendasi AI 3 / tombol Beranda: kartu (dan
   *  urutannya) sudah diambil lewat initializer di atas saat komponen
   *  terpasang. Efek ini hanya menyinkronkan sistem eksternal — menutup
   *  niat di tab sebelumnya dan memberi umpan balik toast. */
  const intentConsumedRef = useRef(false);
  useEffect(() => {
    if (!intent || intentConsumedRef.current) return;
    intentConsumedRef.current = true;
    onConsumeIntent?.();

    if (sessionIds.length === 0) {
      toast({
        title: "Kartu tidak tersedia",
        description:
          "Kartu rekomendasi ini sudah tidak ada. Buka antrean tinjau untuk memilih kartu lain.",
      });
    } else {
      toast({
        title: "Sesi rekomendasi dimulai",
        description: `${sessionIds.length} kartu dari ${intent.label}.`,
      });
    }
  }, [intent, sessionIds.length, onConsumeIntent, toast]);

  const handleRated = (result: SessionReviewResult) => {
    setResults((prev) => [...prev, result]);
    if (sessionIndex + 1 < sessionCards.length) {
      setSessionIndex((index) => index + 1);
    } else {
      setPhase("selesai");
    }
  };

  const handleEndSession = () => {
    const done = results.length;
    setPhase("pratinjau");
    setSessionIds([]);
    setSessionIndex(0);
    setResults([]);
    setSessionLabel(null);
    toast({
      title: "Sesi diakhiri",
      description:
        done > 0
          ? `${done} kartu sudah dicatat. Sisa kartu tetap menunggu di antrean.`
          : "Belum ada kartu yang dinilai kali ini.",
    });
    onNavigate("beranda");
  };

  // ---------------------------------------------------------------- selesai
  if (phase === "selesai") {
    return (
      <SessionSummary
        results={results}
        onGoHome={() => onNavigate("beranda")}
        onAddMaterial={() => onNavigate("unggah")}
      />
    );
  }

  // ------------------------------------------------------------- berlangsung
  if (phase === "berlangsung" && currentCard) {
    const total = sessionCards.length;
    const currentNumber = Math.min(sessionIndex + 1, total);
    const percent =
      total > 0 ? Math.round((results.length / total) * 100) : 0;
    const remainingMinutes = estimateRemainingMinutes(
      sessionCards.slice(sessionIndex)
    );

    return (
      <div className="space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Sesi tinjau
            </h1>
            <p className="mt-1 text-sm text-ink-soft">
              {courseName} · {currentCard.topic}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleEndSession}
            className="h-11 rounded-lg border-line bg-card px-5 text-ink hover:bg-shell"
          >
            <LogOut className="size-4" aria-hidden="true" />
            Akhiri sesi
          </Button>
        </header>

        <Card className="gap-3 rounded-xl border-line p-4 shadow-xs sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs sm:text-sm">
            <p className="font-semibold text-ink">
              Kartu {currentNumber} dari {total}
            </p>
            {sessionLabel && (
              <span className="inline-flex items-center gap-1 rounded-full border border-ai3/30 bg-ai3-soft px-2.5 py-0.5 text-[11px] font-medium text-ai3">
                <Sparkles className="size-3" aria-hidden="true" />
                Sesi rekomendasi AI 3 · {sessionLabel}
              </span>
            )}
            <p className="text-ink-soft">
              Sisa waktu belajar hari ini: {remainingMinutes} menit
            </p>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label="Kemajuan sesi tinjau"
            className="h-2 w-full overflow-hidden rounded-full bg-ai2/15"
          >
            <div
              className="h-full rounded-full bg-ai2 transition-[width] duration-300 ease-out"
              style={{ width: `${percent}%` }}
            />
          </div>
        </Card>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={currentCard.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <ActiveCardSession
              card={currentCard}
              courseName={courseName}
              daysToExam={daysToExam}
              onRated={handleRated}
            />
          </motion.div>
        </AnimatePresence>
      </div>
    );
  }

  // -------------------------------------------------- berlangsung tanpa kartu
  if (phase === "berlangsung") {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Sesi tinjau
        </h1>
        <p className="text-sm text-ink-soft">
          Tidak ada kartu tersisa di sesi ini — semua kartu sudah tercatat.
        </p>
        <Button
          type="button"
          size="lg"
          onClick={() => setPhase("pratinjau")}
          className="h-11 rounded-lg px-5"
        >
          Lihat antrean
        </Button>
      </div>
    );
  }

  // ---------------------------------------------------------------- pratinjau
  const sessionLimit = Math.max(1, profile.dailyTarget);
  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Sesi tinjau
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            {queue.length > 0
              ? `${queue.length} kartu jatuh tempo hari ini dan menunggu kamu.`
              : "Tidak ada kartu jatuh tempo hari ini. Kerja bagus!"}
          </p>
        </div>
        <Button
          type="button"
          size="lg"
          onClick={startSession}
          disabled={queue.length === 0}
          className="h-11 rounded-lg px-5"
        >
          <Play className="size-4" aria-hidden="true" />
          Mulai sesi
        </Button>
      </header>

      <div className="rounded-xl border border-ai2/25 bg-ai2-soft p-4">
        <p className="text-sm leading-relaxed text-ink">
          <span className="font-semibold">Cara kerja sesi ini:</span> setiap
          kartu punya timer respons otomatis. Penilaianmu (Lagi · Sulit · Baik ·
          Mudah) menggerakkan tangga interval 1 → 3 → 7 → 14 hari — panel AI 2
          akan menunjukkan alasan tiap jadwal dan kamu bebas mengubahnya kapan
          saja.
        </p>
        {queue.length > sessionLimit && (
          <p className="mt-2 text-xs leading-relaxed text-ai2">
            Sesi berikutnya mengambil {sessionLimit} kartu prioritas sesuai
            target harianmu; sisanya tetap di antrean untuk besok.
          </p>
        )}
      </div>

      <Card className="gap-0 rounded-xl border-line p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <AIBadge module={2} />
        </div>
        <h2 className="mt-3 text-lg font-bold tracking-tight text-ink">
          Antrean kartu jatuh tempo
        </h2>

        {queue.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-line bg-canvas p-4 text-sm text-ink-soft">
            Semua kartu sudah sesuai jadwal. Kembali lagi besok atau tambah
            materi baru di tab Unggah.
          </p>
        ) : (
          <ul className="scroll-slim mt-4 max-h-96 divide-y divide-line overflow-y-auto pr-2">
            {queue.map(({ card, courseName, daysLate }) => (
              <li key={card.id} className="flex items-start gap-3 py-3.5">
                <span
                  className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas"
                  aria-hidden="true"
                >
                  <ListChecks className="size-4 text-ink-soft" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {card.question}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    {courseName} · {card.topic} · interval {card.intervalDays}{" "}
                    hari
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <span className="rounded-full border border-line bg-card px-2 py-0.5 text-[11px] font-medium text-ink-soft">
                      {daysLate === 0
                        ? "Jatuh tempo hari ini"
                        : `Terlambat ${daysLate} hari`}
                    </span>
                    {card.needsCheck && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-ai2/30 bg-ai2-soft px-2 py-0.5 text-[11px] font-medium text-ai2">
                        <AlertTriangle className="size-3" aria-hidden="true" />
                        Perlu dicek
                      </span>
                    )}
                    {card.wrongCount > 0 && (
                      <span className="rounded-full border border-line bg-card px-2 py-0.5 text-[11px] font-medium text-ink-soft">
                        Salah {card.wrongCount}x
                      </span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
