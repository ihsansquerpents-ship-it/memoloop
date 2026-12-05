"use client";

import { motion } from "framer-motion";
import { BellRing, Play, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatReminderTime } from "@/lib/dates";

/** Banner pengingat lembut: muncul saat waktu sudah melewati jam pengingat
 *  sementara masih ada kartu jatuh tempo (dan pengingat diaktifkan). */
export function ReminderBanner({
  dueCount,
  reminderTime,
  onStart,
  onDismiss,
}: {
  dueCount: number;
  reminderTime: string;
  onStart: () => void;
  onDismiss: () => void;
}) {
  return (
    <motion.aside
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      aria-label="Pengingat belajar"
      className="flex flex-col gap-3 rounded-xl border border-ai2/25 bg-ai2-soft p-4 sm:flex-row sm:items-center"
    >
      <span
        className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-ai2 text-white"
        aria-hidden="true"
      >
        <BellRing className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">
          Sudah lewat jam {formatReminderTime(reminderTime)} — waktunya sesi
          belajar
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
          Masih ada {dueCount} kartu menunggu ditinjau hari ini. Sesi singkat
          sekarang menjaga retensimu tetap di atas target 80%.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          size="sm"
          className="h-11 rounded-lg px-5 sm:h-9"
          onClick={onStart}
        >
          <Play className="size-3.5" aria-hidden="true" />
          Mulai sekarang
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 text-ink-soft hover:text-ink sm:size-9"
          aria-label="Tutup pengingat"
          onClick={onDismiss}
        >
          <X className="size-4" />
        </Button>
      </div>
    </motion.aside>
  );
}
