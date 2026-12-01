"use client";

import { motion } from "framer-motion";

import { Card } from "@/components/ui/card";
import { getRetentionTarget, type RetentionStats } from "@/lib/stats";
import { cn } from "@/lib/utils";

export function RetentionPanel({ retention }: { retention: RetentionStats }) {
  const target = getRetentionTarget();
  const percent = retention.percent;
  const meetsTarget = percent !== null && percent >= target;

  return (
    <Card className="gap-0 rounded-xl border-line p-5 shadow-xs sm:p-6">
      <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft">
        INDIKATOR KEBERHASILAN — RETENSI MATERI
      </p>
      <div className="mt-3 flex items-baseline gap-2">
        {percent === null ? (
          <span className="text-5xl font-bold tracking-tight text-ink">—</span>
        ) : (
          <motion.span
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="text-5xl font-bold tracking-tight text-ink"
          >
            {percent}%
          </motion.span>
        )}
        <span className="text-sm font-medium text-ink-soft">
          {percent === null
            ? "Belum ada data"
            : meetsTarget
              ? "Melewati target"
              : "Di bawah target"}
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        Persentase kartu yang dijawab benar saat ditinjau ulang setelah 14
        hari.
      </p>

      <div className="relative mt-5">
        <div
          className="h-3 w-full rounded-full bg-shell"
          role="progressbar"
          aria-valuenow={percent ?? 0}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Retensi materi, target 80 persen"
        >
          <div
            className="h-full rounded-full bg-ink transition-[width] duration-700 ease-out"
            style={{ width: `${percent ?? 0}%` }}
          />
        </div>
        <span
          className="absolute -top-1.5 h-6 w-0.5 -translate-x-1/2 rounded-full bg-ink"
          style={{ left: "80%" }}
          aria-hidden="true"
        />
        <span
          className="absolute -top-7 -translate-x-1/2 text-[11px] font-semibold text-ink"
          style={{ left: "80%" }}
          aria-hidden="true"
        >
          80%
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-ink-soft">
        <span>Target: minimal {target}%</span>
        <span>
          {retention.total === 0
            ? "Belum ada tinjauan pada interval 14 hari."
            : `${retention.correct} dari ${retention.total} tinjauan benar`}
        </span>
      </div>
      <p
        className={cn(
          "mt-2 text-xs leading-relaxed",
          meetsTarget ? "text-ink" : "text-ink-soft"
        )}
      >
        {percent === null
          ? "Selesaikan sesi tinjau agar retensi mulai terukur."
          : meetsTarget
            ? "Retensimu stabil di atas target. Pertahankan ritme tinjau ini."
            : "Masih di bawah target 80% — prioritaskan kartu yang sering salah."}
      </p>
    </Card>
  );
}
