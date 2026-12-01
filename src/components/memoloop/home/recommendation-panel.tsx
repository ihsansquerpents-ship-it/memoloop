"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { BellRing, Check, Info, Minus, Plus, X } from "lucide-react";

import { AIBadge } from "@/components/memoloop/ai-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { formatReminderTime } from "@/lib/dates";
import type {
  Recommendation,
  RecommendationDecision,
  RecommendationStatus,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface RecommendationPanelProps {
  recommendations: Recommendation[];
  decisions: Record<string, RecommendationDecision>;
  onDecide: (id: string, status: RecommendationStatus, cardCount: number) => void;
  reminderActive: boolean;
  reminderTime: string;
  onToggleReminder: (active: boolean) => void;
}

export function RecommendationPanel({
  recommendations,
  decisions,
  onDecide,
  reminderActive,
  reminderTime,
  onToggleReminder,
}: RecommendationPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCount, setEditCount] = useState(1);

  const visible = recommendations.filter(
    (rec) => (decisions[rec.id]?.status ?? "pending") !== "rejected"
  );
  const rejectedCount = recommendations.length - visible.length;

  const startEditing = (rec: Recommendation) => {
    setEditingId(rec.id);
    setEditCount(decisions[rec.id]?.cardCount ?? rec.cardIds.length);
  };

  const saveEditing = (rec: Recommendation) => {
    onDecide(rec.id, "modified", Math.max(1, Math.min(editCount, rec.cardIds.length)));
    setEditingId(null);
  };

  return (
    <Card className="gap-0 rounded-xl border-line p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <AIBadge module={3} />
      </div>
      <h2 className="mt-3 text-lg font-bold tracking-tight text-ink">
        Rekomendasi hari ini
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-soft">
        Disusun dari pola belajarmu, kartu yang sering salah, dan jarak ke
        jadwal ujian.
      </p>

      <div className="mt-4 space-y-3">
        {visible.length === 0 && (
          <p className="rounded-lg border border-dashed border-line bg-canvas p-4 text-sm text-ink-soft">
            {rejectedCount > 0
              ? "Semua saran hari ini sudah kamu tanggapi."
              : "Belum ada cukup pola belajar untuk menyusun rekomendasi. Selesaikan sesi tinjau dulu, ya."}
          </p>
        )}

        {visible.map((rec, index) => {
          const decision = decisions[rec.id];
          const status = decision?.status ?? "pending";
          const cardCount = decision?.cardCount ?? rec.cardIds.length;
          const isTop = index === 0;
          const isEditing = editingId === rec.id;

          return (
            <motion.article
              key={rec.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.06, ease: "easeOut" }}
              className={cn(
                "rounded-lg border p-4",
                isTop
                  ? "border-ai3/25 bg-ai3-soft"
                  : "border-line bg-card"
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    isTop
                      ? "bg-ink text-white"
                      : "border border-line bg-shell text-ink"
                  )}
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-sm font-semibold text-ink">{rec.topic}</p>
                    <span className="text-sm text-ink-soft">
                      · {cardCount} kartu
                    </span>
                    <span className="rounded-full border border-line bg-card px-2 py-0.5 text-[11px] font-medium text-ink-soft">
                      {rec.courseName}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                    <span className="font-semibold text-ink">Kenapa:</span>{" "}
                    {rec.reason.replace("Kenapa: ", "")}
                  </p>

                  {status === "accepted" && (
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-white">
                      <Check className="size-3" aria-hidden="true" />
                      Masuk rencana hari ini
                    </p>
                  )}
                  {status === "modified" && (
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-white">
                      <Check className="size-3" aria-hidden="true" />
                      Diubah jadi {cardCount} kartu · masuk rencana
                    </p>
                  )}

                  {isEditing ? (
                    <div className="mt-3 rounded-lg border border-line bg-card p-3">
                      <p className="text-xs text-ink-soft">
                        Atur jumlah kartu untuk topik ini (maksimal{" "}
                        {rec.cardIds.length} kartu tersedia).
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-11 border-line sm:size-9"
                          aria-label="Kurangi jumlah kartu"
                          onClick={() =>
                            setEditCount((n) => Math.max(1, n - 1))
                          }
                        >
                          <Minus className="size-4" />
                        </Button>
                        <span className="w-20 text-center text-sm font-semibold text-ink">
                          {editCount} kartu
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-11 border-line sm:size-9"
                          aria-label="Tambah jumlah kartu"
                          onClick={() =>
                            setEditCount((n) => Math.min(rec.cardIds.length, n + 1))
                          }
                        >
                          <Plus className="size-4" />
                        </Button>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="h-9"
                          onClick={() => saveEditing(rec)}
                        >
                          Simpan perubahan
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-9 text-ink-soft hover:text-ink"
                          onClick={() => setEditingId(null)}
                        >
                          Batal
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {status === "pending" ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            className="h-11 sm:h-9"
                            onClick={() => onDecide(rec.id, "accepted", cardCount)}
                          >
                            <Check className="size-3.5" aria-hidden="true" />
                            Terima
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-11 border-line bg-card hover:bg-shell sm:h-9"
                            onClick={() => startEditing(rec)}
                          >
                            Ubah
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-11 text-ink-soft hover:text-destructive sm:h-9"
                            onClick={() => onDecide(rec.id, "rejected", cardCount)}
                          >
                            <X className="size-3.5" aria-hidden="true" />
                            Tolak
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-11 border-line bg-card hover:bg-shell sm:h-9"
                            onClick={() => startEditing(rec)}
                          >
                            Ubah
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-11 text-ink-soft hover:text-ink sm:h-9"
                            onClick={() => onDecide(rec.id, "pending", cardCount)}
                          >
                            Batalkan
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>

      {rejectedCount > 0 && (
        <p className="mt-3 text-xs text-ink-soft">
          {rejectedCount} saran kamu tolak hari ini — tidak apa-apa, kamu yang
          memegang kendali.
        </p>
      )}

      <div className="mt-5 rounded-lg border border-line bg-canvas p-4">
        <div className="flex items-center gap-3">
          <Checkbox
            id="reminder-active"
            checked={reminderActive}
            onCheckedChange={(checked) => onToggleReminder(checked === true)}
            aria-label="Aktifkan pengingat belajar"
            className="size-5 border-line data-[state=checked]:border-ink data-[state=checked]:bg-ink"
          />
          <label
            htmlFor="reminder-active"
            className="cursor-pointer py-2 text-sm font-medium text-ink"
          >
            Pengingat belajar · Aktif
          </label>
          <BellRing
            className="ml-auto size-4 text-ink-soft"
            aria-hidden="true"
          />
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
          AI mengingatkan di jam yang biasanya kamu belajar:{" "}
          <span className="font-semibold text-ink">
            {formatReminderTime(reminderTime)}
          </span>
          {reminderActive ? "" : " (sedang nonaktif)"}
        </p>
      </div>

      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink-soft">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Saran tidak membandingkan kamu dengan mahasiswa lain. Kamu bisa
        menerima, mengubah, atau menolak setiap saran.
      </p>
    </Card>
  );
}
