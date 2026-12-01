"use client";

import { useMemo } from "react";
import { AlertTriangle, ListChecks, Play } from "lucide-react";

import { AIBadge } from "@/components/memoloop/ai-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { todayISO } from "@/lib/dates";
import { buildDueQueue } from "@/lib/stats";
import { useMemoLoopStore } from "@/lib/store";

export function ReviewScreen() {
  const courses = useMemoLoopStore((s) => s.courses);
  const cards = useMemoLoopStore((s) => s.cards);

  const today = todayISO();
  const queue = useMemo(
    () => buildDueQueue(courses, cards, today),
    [courses, cards, today]
  );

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
        <Button type="button" size="lg" disabled className="h-11 rounded-lg px-5">
          <Play className="size-4" aria-hidden="true" />
          Mulai sesi
        </Button>
      </header>

      <div className="rounded-xl border border-ai2/25 bg-ai2-soft p-4">
        <p className="text-sm leading-relaxed text-ink">
          <span className="font-semibold">Sesi interaktif aktif di Fase 3.</span>{" "}
          Tombol penilaian (Lagi · Sulit · Baik · Mudah) beserta panel
          penjadwalan AI 2 akan hadir di fase berikutnya. Antrean di bawah
          sudah dihitung dari jadwal hari ini.
        </p>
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
                    {courseName} · {card.topic} · interval{" "}
                    {card.intervalDays} hari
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
