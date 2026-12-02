"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDays,
  HelpCircle,
  History,
  PenLine,
  RotateCcw,
  SlidersHorizontal,
  SquarePen,
  Timer,
} from "lucide-react";

import { AIBadge } from "@/components/memoloop/ai-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  INTERVAL_LADDER,
  explainScheduleRecommendation,
  nearestLadderRung,
} from "@/lib/spaced-repetition";
import type { Flashcard } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AI2PanelProps {
  card: Flashcard;
  revealed: boolean;
  responseSeconds: number | null;
  daysToExam: number | null;
  /** Saran murni AI 2 (jalur "Baik") tanpa interval manual. */
  suggestedInterval: number;
  /** Interval yang tampil: manual bila diatur, selain itu saran AI. */
  recommendedInterval: number;
  manualInterval: number | null;
  /** Terapkan interval manual (angka) atau kembali ke saran AI (null). */
  onApplyManual: (days: number | null) => void;
  onEditCard: () => void;
}

function formatDaysToExam(days: number | null): string {
  if (days === null) return "—";
  if (days < 0) return "Sudah lewat";
  if (days === 0) return "Hari ini";
  return `${days} hari`;
}

export function AI2Panel({
  card,
  revealed,
  responseSeconds,
  daysToExam,
  suggestedInterval,
  recommendedInterval,
  manualInterval,
  onApplyManual,
  onEditCard,
}: AI2PanelProps) {
  const [manualOpen, setManualOpen] = useState(false);
  const [draft, setDraft] = useState("");

  const isManual = manualInterval !== null;
  const explanation = explainScheduleRecommendation(
    card,
    daysToExam,
    recommendedInterval,
    isManual
  );
  const currentRung = nearestLadderRung(card.intervalDays);
  const nextRung = nearestLadderRung(recommendedInterval);

  const openManualInput = () => {
    setDraft(String(manualInterval ?? recommendedInterval));
    setManualOpen(true);
  };

  const applyDraft = () => {
    const parsed = Number.parseInt(draft, 10);
    if (!Number.isFinite(parsed)) return;
    onApplyManual(Math.min(90, Math.max(1, parsed)));
    setManualOpen(false);
  };

  return (
    <Card className="gap-0 self-start rounded-xl border-line p-5 shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        <AIBadge module={2} />
      </div>
      <h2 className="mt-3 text-base font-bold tracking-tight text-ink">
        Penjadwalan kartu ini
      </h2>

      <dl className="mt-4 space-y-3 rounded-lg border border-line bg-canvas/60 p-3.5">
        <div className="flex items-center justify-between gap-3">
          <dt className="flex items-center gap-1.5 text-xs text-ink-soft">
            <History className="size-3.5" aria-hidden="true" />
            Riwayat jawaban
          </dt>
          <dd className="text-sm font-semibold text-ink">
            Benar {card.correctCount}x · Salah {card.wrongCount}x
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="flex items-center gap-1.5 text-xs text-ink-soft">
            <Timer className="size-3.5" aria-hidden="true" />
            Kecepatan respons
          </dt>
          <dd
            className={cn(
              "text-sm font-semibold",
              revealed ? "text-ink" : "text-ink-soft"
            )}
          >
            {revealed && responseSeconds !== null
              ? `${responseSeconds} detik`
              : "Menunggu jawaban..."}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="flex items-center gap-1.5 text-xs text-ink-soft">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            Jarak ke ujian
          </dt>
          <dd className="text-sm font-semibold text-ink">
            {formatDaysToExam(daysToExam)}
          </dd>
        </div>
      </dl>

      <div className="mt-4 rounded-lg border border-[#E6D5B8] bg-[#FBF6EC] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold tracking-[0.1em] text-ai2">
            INTERVAL BERIKUTNYA (DISARANKAN AI)
          </span>
          {isManual && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ai2 px-2 py-0.5 text-[10px] font-semibold text-white">
              <PenLine className="size-3" aria-hidden="true" />
              Diubah manual
            </span>
          )}
        </div>
        <p className="mt-2 flex items-baseline gap-1.5">
          <span className="text-3xl font-extrabold tracking-tight text-ink">
            {recommendedInterval}
          </span>
          <span className="text-sm font-semibold text-ai2">hari</span>
        </p>
        <p className="mt-1 text-xs leading-relaxed text-ink-soft">
          {isManual
            ? "Pilihanmu menggantikan saran AI untuk kartu ini."
            : `Perkiraan AI 2 bila kamu menjawab "Baik".`}
        </p>
      </div>

      <div className="mt-4">
        <p className="text-xs font-semibold text-ink">Tangga interval</p>
        <div className="mt-2.5 grid grid-cols-4 gap-2">
          {INTERVAL_LADDER.map((step) => {
            const isCurrent = step === currentRung;
            const isNext = step === nextRung && !isCurrent;
            return (
              <div
                key={step}
                className={cn(
                  "relative rounded-lg border p-2 text-center",
                  isCurrent
                    ? "border-2 border-ai2 bg-ai2-soft"
                    : "border-line bg-card"
                )}
              >
                {isCurrent && (
                  <span className="sr-only">Tahap aktif saat ini</span>
                )}
                {isNext && (
                  <span
                    className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ai2 px-1.5 py-px text-[9px] font-bold text-white"
                    title="Rekomendasi berikutnya"
                  >
                    berikutnya
                  </span>
                )}
                <p
                  className={cn(
                    "text-sm font-bold",
                    isCurrent ? "text-ai2" : "text-ink-soft"
                  )}
                >
                  {step} h
                </p>
              </div>
            );
          })}
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-ink-soft">
          Tahap aktif = interval kartu ini saat ini ({card.intervalDays} hari).{" "}
          {isManual
            ? `Interval manualmu ${manualInterval} hari berada di sekitar tahap ${nextRung} hari.`
            : nextRung !== currentRung
              ? `Rekomendasi berikutnya: tahap ${nextRung} hari.`
              : `Rekomendasi bertahan di tahap ${nextRung} hari.`}
        </p>
      </div>

      <div className="mt-4 rounded-lg border border-ai2/25 bg-ai2-soft p-3.5">
        <p className="flex items-center gap-1.5 text-xs font-bold text-ai2">
          <HelpCircle className="size-3.5" aria-hidden="true" />
          Kenapa jadwal ini?
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-ink">{explanation}</p>
      </div>

      <div className="mt-4 space-y-2.5 border-t border-line pt-4">
        <p className="text-xs font-semibold text-ink">Kendali pengguna</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              manualOpen ? setManualOpen(false) : openManualInput()
            }
            className="h-9 rounded-lg border-line bg-card text-ink hover:bg-shell"
          >
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            Ubah interval manual
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onEditCard}
            className="h-9 rounded-lg border-line bg-card text-ink hover:bg-shell"
          >
            <SquarePen className="size-3.5" aria-hidden="true" />
            Edit kartu
          </Button>
        </div>

        <AnimatePresence initial={false}>
          {manualOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="rounded-lg border border-line bg-canvas p-3">
                <Label
                  htmlFor="manual-interval"
                  className="text-xs text-ink-soft"
                >
                  Interval berikutnya (hari)
                </Label>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <Input
                    id="manual-interval"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={90}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") applyDraft();
                    }}
                    className="h-9 w-24 bg-card"
                    aria-describedby="manual-interval-hint"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={applyDraft}
                    className="h-9 px-4"
                  >
                    Terapkan
                  </Button>
                  {isManual && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onApplyManual(null);
                        setManualOpen(false);
                      }}
                      className="h-9 rounded-lg border-line bg-card px-3 text-ink hover:bg-shell"
                    >
                      <RotateCcw className="size-3.5" aria-hidden="true" />
                      Saran AI
                    </Button>
                  )}
                </div>
                <p
                  id="manual-interval-hint"
                  className="mt-1.5 text-[11px] leading-relaxed text-ink-soft"
                >
                  1–90 hari. Berlaku untuk penilaian Sulit/Baik/Mudah; &quot;Lagi&quot;
                  tetap reset ke 1 hari. Saran AI saat ini:{" "}
                  {suggestedInterval} hari.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Card>
  );
}
