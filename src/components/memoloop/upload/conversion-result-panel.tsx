"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  Check,
  FileText,
  Info,
  Loader2,
  Pencil,
  RotateCcw,
  ScanText,
  ShieldCheck,
} from "lucide-react";

import { AIBadge } from "@/components/memoloop/ai-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { type ExtractCardsResponse, splitTextWithTerms } from "@/lib/extraction";
import { cn } from "@/lib/utils";

interface ConversionResultPanelProps {
  result: ExtractCardsResponse | null;
  /** File asli yang diunggah (untuk pratinjau FOTO ASLI). */
  file: File | null;
  /** URL objek pratinjau gambar; null bila PDF. */
  previewUrl: string | null;
  busy: boolean;
  textValue: string;
  draftValue: string;
  editingText: boolean;
  textAccepted: boolean;
  onDraftChange: (value: string) => void;
  onStartEditText: () => void;
  onFinishEditText: () => void;
  onCancelEditText: () => void;
  onAcceptText: () => void;
  onReset: () => void;
}

export function ConversionResultPanel({
  result,
  file,
  previewUrl,
  busy,
  textValue,
  draftValue,
  editingText,
  textAccepted,
  onDraftChange,
  onStartEditText,
  onFinishEditText,
  onCancelEditText,
  onAcceptText,
  onReset,
}: ConversionResultPanelProps) {
  const parts = useMemo(
    () => splitTextWithTerms(textValue, result?.lowConfidenceTerms ?? []),
    [textValue, result?.lowConfidenceTerms]
  );

  const isImagePreview = Boolean(previewUrl && file?.type.startsWith("image/"));

  return (
    <Card className="gap-0 rounded-xl border-line p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AIBadge module={1} label="AI 1 · hasil OCR" />
        {textAccepted && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-shell px-3 py-1 text-[11px] font-semibold text-ink">
            <Check className="size-3.5" aria-hidden="true" />
            Teks diterima
          </span>
        )}
      </div>
      <h2 className="mt-3 text-lg font-bold tracking-tight text-ink">
        Hasil konversi
      </h2>

      {!result ? (
        busy ? (
          <div className="mt-4 flex min-h-64 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-ai1/40 bg-ai1-soft p-6 text-center">
            <Loader2
              className="size-8 animate-spin text-ai1"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-ink">
              AI 1 sedang membaca materimu langsung di browser…
            </p>
            <p className="max-w-xs text-xs leading-relaxed text-ink-soft">
              Teks PDF dibaca pdf.js; foto dipindai tesseract.js. Materi
              tidak dikirim ke mana pun.
            </p>
          </div>
        ) : (
          <div className="mt-4 flex min-h-64 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-canvas p-6 text-center">
            <ScanText className="size-8 text-ink-soft" aria-hidden="true" />
            <p className="max-w-xs text-sm text-ink-soft">
              Hasil konversi teks dan kartu yang diusulkan AI akan tampil di
              panel ini.
            </p>
          </div>
        )
      ) : (
        <>
          {result.note && (
            <p
              role="status"
              className={cn(
                "mt-3 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs leading-relaxed",
                result.noteKind === "success"
                  ? "border-emerald-200 bg-emerald-50 font-medium text-emerald-800"
                  : result.noteKind === "info"
                    ? "border-line bg-shell text-ink-soft"
                    : "border-yellow-300 bg-yellow-50 text-yellow-900"
              )}
            >
              {result.noteKind === "success" ? (
                <ShieldCheck
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
              ) : result.noteKind === "info" ? (
                <Info
                  className="mt-0.5 size-3.5 shrink-0 text-ink-soft"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
              )}
              {result.note}
            </p>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <section
              aria-label="Pratinjau berkas asli"
              className="rounded-lg border border-line bg-canvas p-3"
            >
              <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft">
                FOTO ASLI
              </p>
              {isImagePreview && previewUrl ? (
                <div className="mt-2 flex max-h-56 items-center justify-center overflow-hidden rounded-md border border-line bg-card">
                  <img
                    src={previewUrl}
                    alt={`Pratinjau berkas: ${file?.name ?? "foto materi"}`}
                    className="max-h-56 w-full object-contain"
                  />
                </div>
              ) : (
                <div className="mt-2 flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line bg-card px-3 py-8 text-center">
                  <FileText className="size-8 text-ink-soft" aria-hidden="true" />
                  <p className="max-w-[16rem] truncate text-sm font-medium text-ink">
                    {file?.name ?? "dokumen.pdf"}
                  </p>
                  <p className="text-xs text-ink-soft">
                    Dokumen PDF · dikonversi sebagai teks
                  </p>
                </div>
              )}
            </section>

            <section
              aria-label="Teks hasil AI"
              className="flex flex-col rounded-lg border border-line bg-card p-3"
            >
              <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft">
                TEKS HASIL AI (BISA DISUNTING)
              </p>
              {editingText ? (
                <Textarea
                  value={draftValue}
                  onChange={(event) => onDraftChange(event.target.value)}
                  aria-label="Sunting teks hasil AI"
                  className="scroll-slim mt-2 min-h-44 flex-1 resize-none border-line bg-card text-sm leading-relaxed text-ink"
                  rows={10}
                />
              ) : (
                <div
                  aria-label="Teks hasil AI"
                  className="scroll-slim mt-2 max-h-56 flex-1 overflow-y-auto whitespace-pre-wrap pr-1 text-sm leading-relaxed text-ink"
                >
                  {parts.map((part, index) =>
                    part.highlight ? (
                      <mark
                        key={index}
                        className="rounded-sm bg-yellow-200 px-1 font-medium text-ink"
                      >
                        {part.text}
                      </mark>
                    ) : (
                      <span key={index}>{part.text}</span>
                    )
                  )}
                </div>
              )}
            </section>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block size-3.5 shrink-0 rounded-sm border border-yellow-300 bg-yellow-200"
            />
            <p className="text-xs text-ink-soft">
              Sorotan kuning = istilah yang dibaca kurang meyakinkan, periksa
              sebelum disimpan.
            </p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {editingText ? (
              <>
                <Button
                  type="button"
                  onClick={onFinishEditText}
                  className="h-10 rounded-lg"
                >
                  <Check className="size-4" aria-hidden="true" />
                  Selesai &amp; terima teks
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onCancelEditText}
                  className="h-10 border-line"
                >
                  Batal sunting
                </Button>
              </>
            ) : textAccepted ? (
              <Button
                type="button"
                variant="outline"
                onClick={onStartEditText}
                className="h-10 border-line"
              >
                <Pencil className="size-4" aria-hidden="true" />
                Edit manual
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  onClick={onAcceptText}
                  className="h-10 rounded-lg"
                >
                  <Check className="size-4" aria-hidden="true" />
                  Terima teks
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onStartEditText}
                  className="h-10 border-line"
                >
                  <Pencil className="size-4" aria-hidden="true" />
                  Edit manual
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={onReset}
              className="h-10 border-line"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              Unggah ulang
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
