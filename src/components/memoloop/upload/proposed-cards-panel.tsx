"use client";

import {
  AlertTriangle,
  Check,
  GitMerge,
  Loader2,
  Pencil,
  Save,
  Undo2,
} from "lucide-react";

import { AIBadge } from "@/components/memoloop/ai-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import type { ProposedCardRow } from "@/lib/extraction";
import { cn } from "@/lib/utils";

interface ProposedCardsPanelProps {
  rows: ProposedCardRow[];
  saving: boolean;
  /** True saat langkah 3 (buat kartu) aktif. */
  active: boolean;
  onToggleChecked: (localId: string) => void;
  onStartEdit: (localId: string) => void;
  onFinishEdit: (localId: string) => void;
  onCancelEdit: (localId: string) => void;
  onDraftChange: (
    localId: string,
    field: "question" | "answer",
    value: string
  ) => void;
  onToggleMerge: (localId: string) => void;
  onCancelAll: () => void;
  onSave: () => void;
}

interface RowItemProps {
  row: ProposedCardRow;
  onToggleChecked: (localId: string) => void;
  onStartEdit: (localId: string) => void;
  onFinishEdit: (localId: string) => void;
  onCancelEdit: (localId: string) => void;
  onDraftChange: (
    localId: string,
    field: "question" | "answer",
    value: string
  ) => void;
  onToggleMerge: (localId: string) => void;
}

function ProposedCardRowItem({
  row,
  onToggleChecked,
  onStartEdit,
  onFinishEdit,
  onCancelEdit,
  onDraftChange,
  onToggleMerge,
}: RowItemProps) {
  return (
    <li
      className={cn(
        "rounded-xl border bg-card p-4 transition-colors",
        row.checked ? "border-line" : "border-dashed border-line opacity-75"
      )}
    >
      {row.editing ? (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor={`${row.localId}-question`}
              className="text-xs font-semibold text-ink"
            >
              T: Pertanyaan
            </label>
            <Textarea
              id={`${row.localId}-question`}
              value={row.draftQuestion}
              onChange={(event) =>
                onDraftChange(row.localId, "question", event.target.value)
              }
              rows={2}
              className="scroll-slim resize-none border-line text-sm text-ink"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor={`${row.localId}-answer`}
              className="text-xs font-semibold text-ink"
            >
              J: Jawaban
            </label>
            <Textarea
              id={`${row.localId}-answer`}
              value={row.draftAnswer}
              onChange={(event) =>
                onDraftChange(row.localId, "answer", event.target.value)
              }
              rows={2}
              className="scroll-slim resize-none border-line text-sm text-ink"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => onFinishEdit(row.localId)}
              className="h-9 rounded-lg"
            >
              <Check className="size-3.5" aria-hidden="true" />
              Selesai
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onCancelEdit(row.localId)}
              className="h-9 border-line"
            >
              Batal
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          <Checkbox
            checked={row.checked}
            onCheckedChange={() => onToggleChecked(row.localId)}
            aria-label={`Pilih kartu: ${row.question}`}
            className="mt-1"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <p className="text-sm font-medium text-ink">
                <span className="font-bold">T:</span> {row.question}
              </p>
              {row.needsCheck && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-yellow-300 bg-yellow-100 px-2.5 py-0.5 text-[11px] font-semibold text-yellow-900">
                  <AlertTriangle className="size-3" aria-hidden="true" />
                  Perlu dicek
                </span>
              )}
              {row.match && !row.mergeIntoId && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-shell px-2.5 py-0.5 text-[11px] font-semibold text-ink-soft">
                  <GitMerge className="size-3" aria-hidden="true" />
                  Mirip kartu yang sudah ada
                </span>
              )}
              {row.match && !row.mergeIntoId && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onToggleMerge(row.localId)}
                  className="h-7 shrink-0 rounded-full border-line px-2.5 text-[11px]"
                >
                  Gabung
                </Button>
              )}
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
              <span className="font-bold">J:</span> {row.answer}
            </p>

            {row.mergeIntoId && row.match && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-ai1/30 bg-ai1-soft px-3 py-2 text-xs text-ink">
                <span className="flex shrink-0 items-center gap-1.5 font-semibold">
                  <GitMerge className="size-3.5 text-ai1" aria-hidden="true" />
                  Digabung ke kartu lama
                </span>
                <span
                  className="min-w-0 flex-1 truncate text-ink-soft"
                  title={row.match.question}
                >
                  &ldquo;{row.match.question}&rdquo; · {row.match.courseName}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleMerge(row.localId)}
                  className="inline-flex shrink-0 items-center gap-1 font-semibold text-ai1 underline-offset-2 hover:underline"
                >
                  <Undo2 className="size-3" aria-hidden="true" />
                  Urungkan
                </button>
              </div>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onStartEdit(row.localId)}
            aria-label={`Sunting kartu: ${row.question}`}
            className="h-8 shrink-0 px-2.5 text-ink-soft hover:text-ink"
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            Edit
          </Button>
        </div>
      )}
    </li>
  );
}

export function ProposedCardsPanel({
  rows,
  saving,
  active,
  onToggleChecked,
  onStartEdit,
  onFinishEdit,
  onCancelEdit,
  onDraftChange,
  onToggleMerge,
  onCancelAll,
  onSave,
}: ProposedCardsPanelProps) {
  const checkedCount = rows.filter((row) => row.checked).length;
  const mergeCount = rows.filter((row) => row.checked && row.mergeIntoId).length;

  return (
    <Card
      className={cn(
        "gap-0 rounded-xl border-line p-5 shadow-xs transition-colors sm:p-6",
        active && "border-ai1/40 ring-1 ring-ai1/20"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AIBadge module={1} label="AI 1 · dari teks ke pasangan tanya-jawab" />
        <p className="text-xs font-medium text-ink-soft">
          {checkedCount} dari {rows.length} kartu dipilih
          {mergeCount > 0 ? ` · ${mergeCount} digabung` : ""}
        </p>
      </div>
      <h2 className="mt-3 text-lg font-bold tracking-tight text-ink">
        Kartu yang diusulkan
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        Centang kartu yang ingin disimpan. Periksa jawabannya sebelum
        menyimpan.
      </p>

      <ul
        aria-label="Daftar kartu usulan"
        className="scroll-slim mt-4 max-h-96 space-y-3 overflow-y-auto pr-1.5"
      >
        {rows.map((row) => (
          <ProposedCardRowItem
            key={row.localId}
            row={row}
            onToggleChecked={onToggleChecked}
            onStartEdit={onStartEdit}
            onFinishEdit={onFinishEdit}
            onCancelEdit={onCancelEdit}
            onDraftChange={onDraftChange}
            onToggleMerge={onToggleMerge}
          />
        ))}
        {rows.length === 0 && (
          <li className="rounded-lg border border-dashed border-line bg-canvas p-4 text-center text-xs leading-relaxed text-ink-soft">
            Belum ada kartu yang bisa disusun dari teks ini — coba perjelas
            materi atau lengkapi teksnya, lalu terima ulang teksnya.
          </li>
        )}
      </ul>

      <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4 lg:flex-row lg:items-center lg:justify-between">
        <p className="max-w-xl text-xs leading-relaxed text-ink-soft">
          AI bisa salah baca atau salah menyimpulkan. Kamu yang memutuskan
          kartu mana yang disimpan.
        </p>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancelAll}
            disabled={saving}
            className="h-10 border-line"
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={onSave}
            disabled={checkedCount === 0 || saving}
            className="h-10 rounded-lg"
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-4" aria-hidden="true" />
            )}
            Simpan {checkedCount} kartu ke MemoLoop
          </Button>
        </div>
      </div>
    </Card>
  );
}
