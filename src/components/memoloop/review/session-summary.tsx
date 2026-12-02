"use client";

import {
  Check,
  CheckCircle2,
  Home,
  Layers,
  RotateCcw,
  Timer,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { addDaysISO, formatIndoShortDate, todayISO } from "@/lib/dates";
import {
  type SessionReviewResult,
  formatDuration,
} from "@/lib/review-session";
import { isCorrectRating } from "@/lib/spaced-repetition";
import type { Rating } from "@/lib/types";
import { cn } from "@/lib/utils";

const RATING_CHIP_STYLES: Record<Rating, string> = {
  Lagi: "border-destructive/30 bg-destructive/5 text-destructive",
  Sulit: "border-line bg-card text-ink-soft",
  Baik: "border-ai2/30 bg-ai2-soft text-ai2",
  Mudah: "border-ai2/30 bg-ai2-soft text-ai2",
};

function RatingChip({ rating }: { rating: Rating }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
        RATING_CHIP_STYLES[rating]
      )}
    >
      {rating === "Lagi" && <RotateCcw className="size-3" aria-hidden="true" />}
      {rating === "Baik" && <Check className="size-3" aria-hidden="true" />}
      {rating}
    </span>
  );
}

/** Layar ringkasan setelah seluruh kartu sesi selesai ditinjau. */
export function SessionSummary({
  results,
  onGoHome,
  onAddMaterial,
}: {
  results: SessionReviewResult[];
  onGoHome: () => void;
  onAddMaterial: () => void;
}) {
  const total = results.length;
  const correct = results.filter((result) => isCorrectRating(result.rating)).length;
  const again = results.filter((result) => result.rating === "Lagi").length;
  const hard = results.filter((result) => result.rating === "Sulit").length;
  const totalSeconds = results.reduce(
    (sum, result) => sum + result.responseSeconds,
    0
  );
  const avgSeconds = total > 0 ? Math.round(totalSeconds / total) : 0;
  const today = todayISO();

  const stats = [
    {
      icon: Layers,
      label: "Kartu ditinjau",
      value: `${total}`,
      className: "text-ink",
    },
    {
      icon: Check,
      label: "Jawaban benar",
      value: `${correct}`,
      hint: "Baik · Mudah",
      className: "text-ai2",
    },
    {
      icon: RotateCcw,
      label: "Dijawab Lagi",
      value: `${again}`,
      hint: hard > 0 ? `+${hard} Sulit` : undefined,
      className: "text-destructive",
    },
    {
      icon: Timer,
      label: "Rata-rata respons",
      value: `${avgSeconds}`,
      unit: "detik",
      className: "text-ink",
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-4">
          <span
            className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-ai2 text-white"
            aria-hidden="true"
          >
            <CheckCircle2 className="size-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Sesi selesai!
            </h1>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink-soft">
              Kamu menyelesaikan {total} kartu hari ini. AI 2 sudah memperbarui
              jadwal tiap kartu berdasarkan penilaian dan waktu responsmu.
            </p>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <Card
            key={stat.label}
            className="gap-0 rounded-xl border-line p-4 shadow-xs"
          >
            <p className="flex items-center gap-1.5 text-xs text-ink-soft">
              <stat.icon className="size-3.5" aria-hidden="true" />
              {stat.label}
            </p>
            <p className="mt-1.5 flex items-baseline gap-1">
              <span
                className={cn("text-2xl font-extrabold tracking-tight", stat.className)}
              >
                {stat.value}
              </span>
              {stat.unit && (
                <span className="text-xs font-semibold text-ink-soft">
                  {stat.unit}
                </span>
              )}
              {stat.hint && (
                <span className="text-[11px] text-ink-soft">{stat.hint}</span>
              )}
            </p>
          </Card>
        ))}
      </div>

      <p className="text-sm text-ink-soft">
        Total waktu belajar sesi ini:{" "}
        <span className="font-semibold text-ink">
          {formatDuration(totalSeconds)}
        </span>
      </p>

      <Card className="gap-0 rounded-xl border-line p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-bold tracking-tight text-ink">
          Jadwal baru kartu-kartu ini
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          Interval lama → baru, lalu kapan kartu akan muncul kembali.
        </p>
        <ul className="scroll-slim mt-3 max-h-80 divide-y divide-line overflow-y-auto pr-2">
          {results.map((result) => (
            <li
              key={result.cardId}
              className="flex items-start justify-between gap-3 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">
                  {result.question}
                </p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {result.courseName} · interval {result.intervalBefore} →{" "}
                  {result.intervalAfter} hari · respons {result.responseSeconds}{" "}
                  detik
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <RatingChip rating={result.rating} />
                <p className="text-[11px] text-ink-soft">
                  muncul lagi {formatIndoShortDate(addDaysISO(today, result.intervalAfter))}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <div className="rounded-xl border border-ai2/25 bg-ai2-soft p-4">
        <p className="text-sm font-semibold text-ink">
          Riwayat tersimpan untuk AI 2.
        </p>
        <p className="mt-1 text-xs leading-relaxed text-ink-soft">
          Kartu yang dijawab &quot;Lagi&quot; dijadwalkan muncul lagi besok,
          sedangkan kartu yang kamu nilai &quot;Baik&quot; atau &quot;Mudah&quot; naik ke tahap
          interval berikutnya. Kamu bisa mengubah jadwalnya kapan saja lewat
          panel penjadwalan di sesi berikutnya.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="button"
          size="lg"
          onClick={onGoHome}
          className="h-11 rounded-lg px-6"
        >
          <Home className="size-4" aria-hidden="true" />
          Kembali ke Beranda
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={onAddMaterial}
          className="h-11 rounded-lg border-line bg-card px-6 text-ink hover:bg-shell"
        >
          <Upload className="size-4" aria-hidden="true" />
          Unggah materi baru
        </Button>
      </div>
    </div>
  );
}
