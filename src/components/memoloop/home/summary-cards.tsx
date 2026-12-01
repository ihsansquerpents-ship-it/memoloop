"use client";

import { motion } from "framer-motion";
import { CalendarClock, CalendarDays, Target } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const item = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0 },
};

export interface SummaryCardsProps {
  dueCount: number;
  overdueCount: number;
  nearestExam: { name: string; days: number } | null;
  reviewedToday: number;
  dailyTarget: number;
}

export function SummaryCards({
  dueCount,
  overdueCount,
  nearestExam,
  reviewedToday,
  dailyTarget,
}: SummaryCardsProps) {
  const targetPercent =
    dailyTarget > 0 ? Math.min(100, Math.round((reviewedToday / dailyTarget) * 100)) : 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <motion.div
        variants={item}
        initial="hidden"
        animate="show"
        transition={{ duration: 0.35, ease: "easeOut" }}
      >
        <Card className="h-full gap-0 rounded-xl border-line p-5 shadow-xs transition-transform duration-200 hover:-translate-y-0.5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft">
              KARTU JATUH TEMPO
            </p>
            <span
              className="flex size-8 items-center justify-center rounded-lg border border-line bg-canvas"
              aria-hidden="true"
            >
              <CalendarClock className="size-4 text-ink-soft" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-ink">
            {dueCount}{" "}
            <span className="text-base font-medium text-ink-soft">kartu</span>
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {overdueCount > 0
              ? `Termasuk ${overdueCount} kartu yang melewati jadwal.`
              : "Semua sesuai jadwal hari ini."}
          </p>
        </Card>
      </motion.div>

      <motion.div
        variants={item}
        initial="hidden"
        animate="show"
        transition={{ duration: 0.35, delay: 0.08, ease: "easeOut" }}
      >
        <Card className="h-full gap-0 rounded-xl border-line p-5 shadow-xs transition-transform duration-200 hover:-translate-y-0.5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft">
              UJIAN TERDEKAT
            </p>
            <span
              className="flex size-8 items-center justify-center rounded-lg border border-line bg-canvas"
              aria-hidden="true"
            >
              <CalendarDays className="size-4 text-ink-soft" />
            </span>
          </div>
          {nearestExam ? (
            <>
              <p className="mt-3 truncate text-2xl font-bold tracking-tight text-ink">
                {nearestExam.name}
              </p>
              <p className="mt-1 text-sm font-medium text-ink-soft">
                {nearestExam.days === 0
                  ? "Hari ini"
                  : `${nearestExam.days} hari lagi`}
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-ink-soft">
              Belum ada jadwal ujian yang akan datang.
            </p>
          )}
        </Card>
      </motion.div>

      <motion.div
        variants={item}
        initial="hidden"
        animate="show"
        transition={{ duration: 0.35, delay: 0.16, ease: "easeOut" }}
      >
        <Card className="h-full gap-0 rounded-xl border-line p-5 shadow-xs transition-transform duration-200 hover:-translate-y-0.5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft">
              TARGET HARIAN
            </p>
            <span
              className="flex size-8 items-center justify-center rounded-lg border border-line bg-canvas"
              aria-hidden="true"
            >
              <Target className="size-4 text-ink-soft" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold tracking-tight text-ink">
            {reviewedToday}{" "}
            <span className="text-base font-medium text-ink-soft">
              dari {dailyTarget} kartu
            </span>
          </p>
          <Progress
            value={targetPercent}
            aria-label={`Progres target harian: ${reviewedToday} dari ${dailyTarget} kartu`}
            className="mt-3 h-2 bg-shell"
          />
          <p className="mt-1.5 text-xs text-ink-soft">
            {reviewedToday >= dailyTarget
              ? "Target hari ini tercapai. Kerja bagus!"
              : `Tersisa ${Math.max(0, dailyTarget - reviewedToday)} kartu lagi.`}
          </p>
        </Card>
      </motion.div>
    </div>
  );
}
