"use client";

import { motion } from "framer-motion";
import { Eye, Info, Timer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RATING_ORDER } from "@/lib/review-session";
import type { Flashcard, Rating } from "@/lib/types";
import { cn } from "@/lib/utils";

interface QuestionPanelProps {
  card: Flashcard;
  /** Jawaban sudah dibuka atau belum. */
  revealed: boolean;
  /** Detik berjalan sejak pertanyaan muncul (timer respons otomatis). */
  elapsedSeconds: number;
  /** Durasi respons yang tercatat saat tombol jawaban ditekan. */
  responseSeconds: number | null;
  /** Pratinjau interval berikutnya untuk tiap tombol penilaian. */
  previews: Record<Rating, number>;
  /** Interval manual pilihan pengguna (bila diatur di panel AI 2). */
  manualInterval: number | null;
  onReveal: () => void;
  onRate: (rating: Rating) => void;
}

const RATING_STYLES: Record<Rating, string> = {
  Lagi: "border-line bg-card hover:border-destructive/60 hover:bg-destructive/5",
  Sulit: "border-line bg-card hover:border-ink hover:bg-shell",
  Baik: "border-ai2/50 bg-ai2-soft hover:border-ai2 hover:bg-ai2-soft",
  Mudah: "border-line bg-card hover:border-ink hover:bg-shell",
};

const RATING_LABEL_STYLES: Record<Rating, string> = {
  Lagi: "text-destructive",
  Sulit: "text-ink",
  Baik: "text-ai2",
  Mudah: "text-ink",
};

export function QuestionPanel({
  card,
  revealed,
  elapsedSeconds,
  responseSeconds,
  previews,
  manualInterval,
  onReveal,
  onRate,
}: QuestionPanelProps) {
  return (
    <Card className="gap-0 self-start rounded-xl border-line p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold tracking-[0.14em] text-ink-soft">
          PERTANYAAN
        </span>
        <span
          title="Timer respons otomatis"
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 py-1 text-xs font-medium text-ink-soft"
        >
          <Timer
            className={cn("size-3.5", !revealed && "animate-pulse text-ai2")}
            aria-hidden="true"
          />
          {revealed && responseSeconds !== null
            ? `${responseSeconds} detik`
            : `${elapsedSeconds} detik`}
          <span className="sr-only">
            {revealed
              ? `Waktu respons tercatat ${responseSeconds ?? 0} detik.`
              : "Timer respons sedang berjalan."}
          </span>
        </span>
      </div>

      <p className="mt-3 whitespace-pre-line text-lg font-semibold leading-relaxed text-ink sm:text-xl">
        {card.question}
      </p>

      {card.needsCheck && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-ai2/30 bg-ai2-soft px-2.5 py-1 text-[11px] font-medium text-ai2">
          Kartu ini ditandai perlu dicek — periksa jawabannya dengan teliti.
        </p>
      )}

      {!revealed ? (
        <div className="mt-6">
          <Button
            type="button"
            size="lg"
            onClick={onReveal}
            className="h-12 w-full rounded-lg px-6 text-base sm:w-auto"
          >
            <Eye className="size-4" aria-hidden="true" />
            Tampilkan jawaban
            <span
              aria-hidden="true"
              className="ml-1 hidden rounded border border-white/30 px-1.5 py-0.5 text-[10px] font-normal opacity-80 sm:inline"
            >
              Spasi
            </span>
          </Button>
          <p className="mt-2.5 text-xs text-ink-soft">
            Coba ingat dulu sebelum membuka jawaban.
          </p>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="mt-5"
        >
          <div className="rounded-xl border-2 border-dashed border-line bg-canvas/60 p-4 sm:p-5">
            <span className="text-[11px] font-bold tracking-[0.14em] text-ink-soft">
              JAWABAN
            </span>
            <p className="mt-2 whitespace-pre-line text-base leading-relaxed text-ink sm:text-lg">
              {card.answer}
            </p>
          </div>

          <div className="mt-6 space-y-3">
            <p className="text-sm font-semibold text-ink">Seberapa ingat kamu?</p>

            {manualInterval !== null && (
              <p className="rounded-lg border border-ai2/30 bg-ai2-soft px-3 py-2 text-xs leading-relaxed text-ai2">
                Interval manual {manualInterval} hari akan dipakai untuk penilaian
                apa pun kecuali &quot;Lagi&quot; (tetap reset ke 1 hari).
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {RATING_ORDER.map((rating, index) => (
                <Button
                  key={rating}
                  type="button"
                  variant="outline"
                  onClick={() => onRate(rating)}
                  aria-label={`${rating} — interval berikutnya ${previews[rating]} hari`}
                  className={cn(
                    "h-auto flex-col items-stretch gap-0.5 rounded-lg py-3",
                    RATING_STYLES[rating]
                  )}
                >
                  <span className="flex w-full items-center justify-between gap-1">
                    <span
                      className={cn(
                        "text-sm font-bold",
                        RATING_LABEL_STYLES[rating]
                      )}
                    >
                      {rating}
                    </span>
                    <kbd
                      aria-hidden="true"
                      className="rounded border border-current/20 px-1 text-[10px] font-medium opacity-40"
                    >
                      {index + 1}
                    </kbd>
                  </span>
                  <span
                    className={cn(
                      "text-xs font-medium",
                      rating === "Baik" ? "text-ai2/80" : "text-ink-soft"
                    )}
                  >
                    {previews[rating]} hari
                  </span>
                </Button>
              ))}
            </div>

            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-ink-soft">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              Pilihanmu dan waktu responsmu dicatat sebagai riwayat untuk AI 2.
            </p>
          </div>
        </motion.div>
      )}
    </Card>
  );
}
