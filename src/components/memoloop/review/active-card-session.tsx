"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { AI2Panel } from "@/components/memoloop/review/ai2-panel";
import { EditCardDialog } from "@/components/memoloop/review/edit-card-dialog";
import { QuestionPanel } from "@/components/memoloop/review/question-panel";
import { useToast } from "@/hooks/use-toast";
import {
  RATING_ORDER,
  type SessionReviewResult,
} from "@/lib/review-session";
import { computeNextInterval } from "@/lib/spaced-repetition";
import { useMemoLoopStore } from "@/lib/store";
import type { Flashcard, Rating } from "@/lib/types";

/**
 * Kartu aktif dalam sesi berjalan. Komponen ini dipasang ulang lewat
 * `key={card.id}` setiap kali kartu berganti, sehingga state sesaat
 * (jawaban terbuka, timer respons, interval manual) otomatis segar
 * tanpa reset effect.
 */
export function ActiveCardSession({
  card,
  courseName,
  daysToExam,
  onRated,
}: {
  card: Flashcard;
  courseName: string;
  daysToExam: number | null;
  onRated: (result: SessionReviewResult) => void;
}) {
  const { toast } = useToast();
  const recordReview = useMemoLoopStore((s) => s.recordReview);

  const [revealed, setRevealed] = useState(false);
  const [responseSeconds, setResponseSeconds] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [manualInterval, setManualInterval] = useState<number | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  /** Timer respons otomatis berjalan sejak kartu ini muncul. */
  const startedAtRef = useRef(Date.now());

  const suggestedInterval = useMemo(
    () => computeNextInterval(card.intervalDays, "Baik", daysToExam),
    [card, daysToExam]
  );
  const recommendedInterval = manualInterval ?? suggestedInterval;

  /** Pratinjau interval tiap tombol penilaian (interval manual diutamakan). */
  const previews = useMemo<Record<Rating, number>>(() => {
    const record = {} as Record<Rating, number>;
    for (const rating of RATING_ORDER) {
      record[rating] = computeNextInterval(
        card.intervalDays,
        rating,
        daysToExam
      );
    }
    if (manualInterval !== null) {
      for (const rating of RATING_ORDER) {
        if (rating !== "Lagi") record[rating] = manualInterval;
      }
    }
    return record;
  }, [card, daysToExam, manualInterval]);

  /** Timer berdetak hanya selama jawaban belum dibuka. */
  useEffect(() => {
    if (revealed) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [revealed]);

  const handleReveal = () => {
    if (revealed) return;
    const seconds = Math.max(
      1,
      Math.round((Date.now() - startedAtRef.current) / 1000)
    );
    setResponseSeconds(seconds);
    setRevealed(true);
  };

  const handleRate = (rating: Rating) => {
    if (!revealed || responseSeconds === null) return;
    const suggested = computeNextInterval(card.intervalDays, rating, daysToExam);
    const applied = rating === "Lagi" ? 1 : (manualInterval ?? suggested);

    recordReview(card.id, rating, responseSeconds, manualInterval ?? undefined);

    onRated({
      cardId: card.id,
      question: card.question,
      courseName,
      rating,
      responseSeconds,
      intervalBefore: card.intervalDays,
      intervalAfter: applied,
    });
  };

  const handleApplyManual = (days: number | null) => {
    setManualInterval(days);
    if (days !== null) {
      toast({
        title: "Interval manual aktif",
        description: `Kartu ini akan dijadwalkan ${days} hari ke depan — pilihanmu diutamakan.`,
      });
    } else {
      toast({
        title: "Kembali ke saran AI",
        description: `AI 2 menyarankan ${suggestedInterval} hari untuk kartu ini.`,
      });
    }
  };

  /** Pintasan keyboard: Spasi/Enter membuka jawaban, 1–4 menilai ingatan. */
  const shortcutsRef = useRef({ reveal: handleReveal, rate: handleRate });
  useEffect(() => {
    shortcutsRef.current = { reveal: handleReveal, rate: handleRate };
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "input, textarea, select, kbd, [role='dialog'], [contenteditable='true']"
        )
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (!revealed && (event.key === " " || event.key === "Enter")) {
        event.preventDefault();
        shortcutsRef.current.reveal();
        return;
      }
      if (revealed) {
        const index = Number.parseInt(event.key, 10);
        if (index >= 1 && index <= 4) {
          event.preventDefault();
          shortcutsRef.current.rate(RATING_ORDER[index - 1]);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [revealed]);

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <QuestionPanel
        card={card}
        revealed={revealed}
        elapsedSeconds={elapsedSeconds}
        responseSeconds={responseSeconds}
        previews={previews}
        manualInterval={manualInterval}
        onReveal={handleReveal}
        onRate={handleRate}
      />

      <AI2Panel
        card={card}
        revealed={revealed}
        responseSeconds={responseSeconds}
        daysToExam={daysToExam}
        suggestedInterval={suggestedInterval}
        recommendedInterval={recommendedInterval}
        manualInterval={manualInterval}
        onApplyManual={handleApplyManual}
        onEditCard={() => setEditOpen(true)}
      />

      <EditCardDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        card={card}
      />
    </div>
  );
}
