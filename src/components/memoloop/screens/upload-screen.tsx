"use client";

import { Camera, FileUp, ImagePlus, ScanText } from "lucide-react";

import { AIBadge } from "@/components/memoloop/ai-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMemoLoopStore } from "@/lib/store";

const STEPS = [
  { label: "1 · Unggah", active: true },
  { label: "2 · Periksa teks", active: false },
  { label: "3 · Buat kartu", active: false },
];

export function UploadScreen() {
  const courses = useMemoLoopStore((s) => s.courses);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Unggah materi kuliah
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          Ubah foto catatan, slide, atau PDF menjadi flashcard yang siap
          dijadwalkan.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {STEPS.map((step) => (
          <span
            key={step.label}
            className={
              step.active
                ? "rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-white"
                : "rounded-full border border-line bg-card px-3.5 py-1.5 text-xs font-medium text-ink-soft"
            }
          >
            {step.label}
          </span>
        ))}
      </div>

      <div className="rounded-xl border border-ai1/20 bg-ai1-soft p-4">
        <p className="text-sm leading-relaxed text-ink">
          <span className="font-semibold">Layar ini aktif di Fase 2.</span>{" "}
          Konversi OCR (AI 1) dengan fallback simulasi akan tersedia di fase
          berikutnya — alur dan tata letaknya sudah disiapkan di bawah.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="gap-0 rounded-xl border-line p-5 shadow-xs sm:p-6">
          <AIBadge module={1} />
          <h2 className="mt-3 text-lg font-bold tracking-tight text-ink">
            Materi sumber
          </h2>

          <div className="mt-4 flex min-h-36 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-canvas p-6 text-center">
            <ImagePlus className="size-8 text-ink-soft" aria-hidden="true" />
            <p className="text-sm font-medium text-ink-soft">
              Tarik foto catatan, slide, atau PDF ke sini
            </p>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled className="h-10 border-line">
              <FileUp className="size-4" aria-hidden="true" />
              Pilih file
            </Button>
            <Button type="button" variant="outline" disabled className="h-10 border-line">
              <Camera className="size-4" aria-hidden="true" />
              Ambil foto
            </Button>
          </div>

          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="upload-course" className="text-ink">
                Mata kuliah
              </Label>
              <Select disabled>
                <SelectTrigger id="upload-course" className="h-10 w-full border-line bg-card">
                  <SelectValue placeholder="Pilih mata kuliah" />
                </SelectTrigger>
                <SelectContent>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="upload-topic" className="text-ink">
                  Topik atau bab
                </Label>
                <Input
                  id="upload-topic"
                  disabled
                  placeholder="mis. Deadlock"
                  className="h-10 border-line bg-card"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="upload-exam" className="text-ink">
                  Tanggal ujian
                </Label>
                <Input
                  id="upload-exam"
                  type="date"
                  disabled
                  className="h-10 border-line bg-card"
                />
              </div>
            </div>
          </div>

          <Button
            type="button"
            disabled
            className="mt-5 h-11 w-full rounded-lg bg-ai1 text-white hover:bg-ai1/90"
          >
            <ScanText className="size-4" aria-hidden="true" />
            Konversi ke teks
          </Button>
          <p className="mt-3 text-xs leading-relaxed text-ink-soft">
            Materi hanya dipakai untuk belajarmu. Kamu bisa menghapusnya kapan
            saja.
          </p>
        </Card>

        <Card className="gap-0 rounded-xl border-line p-5 shadow-xs sm:p-6">
          <AIBadge module={1} className="opacity-80" />
          <h2 className="mt-3 text-lg font-bold tracking-tight text-ink">
            Hasil konversi
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            AI 1 · hasil OCR akan muncul di sini, lengkap dengan sorotan
            keyakinan rendah.
          </p>
          <div className="mt-4 flex min-h-64 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-canvas p-6 text-center">
            <ScanText className="size-8 text-ink-soft" aria-hidden="true" />
            <p className="max-w-xs text-sm text-ink-soft">
              Hasil konversi teks dan kartu yang diusulkan AI akan tampil di
              panel ini.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
