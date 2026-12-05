"use client";

import { motion } from "framer-motion";
import { Check, TrendingUp } from "lucide-react";

import { Card } from "@/components/ui/card";
import { getRetentionTarget, type RetentionStats } from "@/lib/stats";
import { cn } from "@/lib/utils";

export function RetentionPanel({ retention }: { retention: RetentionStats }) {
  const target = getRetentionTarget();
  const percent = retention.percent;
  const meetsTarget = percent !== null && percent >= target;
  const needed = percent === null ? null : Math.max(0, target - percent);

  return (
    <Card className="gap-0 rounded-xl border-line p-5 shadow-xs sm:p-6">
      <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft">
        INDIKATOR KEBERHASILAN — RETENSI MATERI
      </p>
      <div className="mt-3 flex flex-wrap items-baseline gap-2">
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
        {percent === null ? (
          <span className="text-sm font-medium text-ink-soft">
            Belum ada data
          </span>
        ) : meetsTarget ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white">
            <Check className="size-3" aria-hidden="true" />
            Target tercapai (&ge; {target}%)
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-shell px-2.5 py-1 text-[11px] font-semibold text-ink">
            <TrendingUp className="size-3" aria-hidden="true" />
            Butuh {needed}% lagi menuju {target}%
          </span>
        )}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        Persentase kartu yang dijawab <span className="font-medium">Baik</span>{" "}
        atau <span className="font-medium">Mudah</span> saat ditinjau ulang
        pada kartu yang sudah mencapai interval 14 hari atau telah ditinjau
        ulang minimal 3 kali.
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
            className={cn(
              "h-full rounded-full transition-[width] duration-700 ease-out",
              meetsTarget ? "bg-emerald-600" : "bg-ink"
            )}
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
          {target}%
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-ink-soft">
        <span>Target: minimal {target}%</span>
        <span>
          {retention.total === 0
            ? "Belum ada tinjauan yang memenuhi kriteria retensi."
            : `${retention.correct} dari ${retention.total} tinjauan benar`}
        </span>
      </div>
      <p
        className={cn(
          "mt-2 text-xs leading-relaxed",
          percent !== null && meetsTarget
            ? "text-emerald-700"
            : "text-ink-soft"
        )}
      >
        {percent === null
          ? "Selesaikan sesi tinjau agar retensi mulai terukur."
          : meetsTarget
            ? `Target tercapai (≥ ${target}%) — retensimu stabil di atas garis target. Pertahankan ritme tinjau ini.`
            : `Masih ${needed}% lagi untuk mencapai garis target hitam ${target}% — prioritaskan kartu yang sering kamu jawab "Lagi".`}
      </p>
    </Card>
  );
}
