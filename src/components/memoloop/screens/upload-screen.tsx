"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  FileText,
  FileUp,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Plus,
  ScanText,
  ShieldCheck,
  X,
} from "lucide-react";

import { AIBadge } from "@/components/memoloop/ai-badge";
import { ConversionResultPanel } from "@/components/memoloop/upload/conversion-result-panel";
import { ProposedCardsPanel } from "@/components/memoloop/upload/proposed-cards-panel";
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
import { useToast } from "@/hooks/use-toast";
import { todayISO } from "@/lib/dates";
import { generateCardsFromText } from "@/lib/card-generator";
import { type ExtractCardsResponse, type ProposedCardRow } from "@/lib/extraction";
import { extractTextLocally } from "@/lib/local-extract";
import { useMemoLoopStore } from "@/lib/store";
import { findBestMatch } from "@/lib/text-similarity";
import type { TabKey } from "@/lib/types";
import { cn } from "@/lib/utils";

const NEW_COURSE_VALUE = "__new__";
const MAX_FILE_MB = 20;
const STEP_LABELS = ["1 · Unggah", "2 · Periksa teks", "3 · Buat kartu"];

let rowSequence = 0;
function nextRowId(): string {
  rowSequence += 1;
  return `row-${rowSequence}`;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function Stepper({ step }: { step: 1 | 2 | 3 }) {
  return (
    <ol
      aria-label="Langkah unggah materi"
      className="flex flex-wrap items-center gap-2"
    >
      {STEP_LABELS.map((label, index) => {
        const value = index + 1;
        const isActive = value === step;
        const isDone = value < step;
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              aria-current={isActive ? "step" : undefined}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold",
                isActive && "bg-ink text-white",
                isDone && "border border-ink/20 bg-card text-ink",
                !isActive && !isDone && "border border-line bg-card text-ink-soft"
              )}
            >
              {isDone && <Check className="size-3.5" aria-hidden="true" />}
              {label}
            </span>
            {index < STEP_LABELS.length - 1 && (
              <span
                aria-hidden="true"
                className="hidden h-px w-4 bg-line sm:block"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function UploadScreen({ onNavigate }: { onNavigate: (tab: TabKey) => void }) {
  const { toast } = useToast();
  const courses = useMemoLoopStore((s) => s.courses);
  const cards = useMemoLoopStore((s) => s.cards);
  const addCards = useMemoLoopStore((s) => s.addCards);
  const addCourse = useMemoLoopStore((s) => s.addCourse);
  const updateCard = useMemoLoopStore((s) => s.updateCard);
  const updateCourse = useMemoLoopStore((s) => s.updateCourse);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [courseValue, setCourseValue] = useState<string>("");
  const [newCourseName, setNewCourseName] = useState("");
  const [topic, setTopic] = useState("");
  const [examDate, setExamDate] = useState("");
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /**
   * Status progres sementara saat konversi berjalan lokal di browser
   * (mis. "Memindai teks... 65%" / "Membaca teks PDF...") — tampil pada
   * tombol konversi menggantikan teks "Mengonversi…".
   */
  const [scanStatus, setScanStatus] = useState<string | null>(null);

  const [result, setResult] = useState<ExtractCardsResponse | null>(null);
  const [textValue, setTextValue] = useState("");
  const [textDraft, setTextDraft] = useState("");
  const [editingText, setEditingText] = useState(false);
  const [textAccepted, setTextAccepted] = useState(false);
  const [rows, setRows] = useState<ProposedCardRow[]>([]);
  const [saving, setSaving] = useState(false);

  const [dragging, setDragging] = useState(false);
  const pickFileRef = useRef<HTMLInputElement>(null);
  const captureRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);

  // URL objek pratinjau otomatis dilepas saat diganti atau layar ditutup.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const step: 1 | 2 | 3 = !result ? 1 : !textAccepted ? 2 : 3;

  const selectFile = useCallback((picked: File | null) => {
    if (!picked) return;
    const isPdf =
      picked.type === "application/pdf" ||
      picked.name.toLowerCase().endsWith(".pdf");
    if (!picked.type.startsWith("image/") && !isPdf) {
      setError("Format harus JPG, PNG, atau PDF.");
      return;
    }
    if (picked.size > MAX_FILE_MB * 1024 * 1024) {
      setError(`Ukuran file maksimal ${MAX_FILE_MB} MB.`);
      return;
    }
    setError(null);
    setFile(picked);
    setPreviewUrl(
      picked.type.startsWith("image/") ? URL.createObjectURL(picked) : null
    );
  }, []);

  const clearFile = useCallback(() => {
    setFile(null);
    setPreviewUrl(null);
  }, []);

  const resetForm = useCallback(() => {
    setFile(null);
    setPreviewUrl(null);
    setResult(null);
    setTextValue("");
    setTextDraft("");
    setEditingText(false);
    setTextAccepted(false);
    setRows([]);
    setTopic("");
    setCourseValue("");
    setNewCourseName("");
    setExamDate("");
    setError(null);
    setScanStatus(null);
  }, []);

  const handleCourseChange = useCallback(
    (value: string) => {
      setCourseValue(value);
      if (value === NEW_COURSE_VALUE) {
        setExamDate("");
      } else {
        const course = courses.find((c) => c.id === value);
        setExamDate(course?.examDate ?? "");
      }
    },
    [courses]
  );

  const applyResult = useCallback(
    (data: ExtractCardsResponse) => {
      setResult(data);
      setTextValue(data.extractedText);
      setTextDraft(data.extractedText);
      setEditingText(false);
      setTextAccepted(false);
      // Kartu usulan TIDAK dibuat di tahap ini — generateCardsFromText
      // menyusun kartu dari teks yang dikonfirmasi pengguna di langkah 2.
      setRows([]);
      window.setTimeout(
        () =>
          resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
        200
      );
    },
    []
  );

  const handleConvert = useCallback(async () => {
    if (converting) return;
    if (!file) {
      setError("Pilih dulu foto catatan, slide, atau PDF.");
      return;
    }

    let courseName = "";
    if (courseValue === NEW_COURSE_VALUE) {
      courseName = newCourseName.trim();
      if (!courseName) {
        setError("Isi nama mata kuliah baru.");
        return;
      }
    } else {
      courseName = courses.find((c) => c.id === courseValue)?.name ?? "";
      if (!courseValue || !courseName) {
        setError("Pilih mata kuliah terlebih dahulu.");
        return;
      }
    }
    if (!topic.trim()) {
      setError("Isi topik atau bab materi.");
      return;
    }

    setError(null);
    setScanStatus(null);
    setConverting(true);
    try {
      // Konversi 100% lokal di browser (AI 1): pdfjs-dist untuk teks PDF,
      // tesseract.js (ind+eng) untuk foto dan PDF hasil pindai. Tidak ada
      // panggilan ke Gemini API, /api/extract-cards, maupun API eksternal
      // lain — materi tidak pernah meninggalkan perangkat pengguna.
      // Progres pemindaian (mis. "Memindai teks... 65%") tampil pada tombol.
      const local = await extractTextLocally(file, (status) =>
        setScanStatus(status)
      );

      const note =
        local.source === "pdf-ocr"
          ? "Diproses langsung di browser · Tanpa API eksternal & privasi materi terjaga — PDF terdeteksi sebagai hasil pindai, 3 halaman pertama dibaca ulang dengan OCR."
          : "Diproses langsung di browser · Tanpa API eksternal & privasi materi terjaga";

      applyResult({
        mode: "local",
        note,
        noteKind: "success",
        source: local.source,
        extractedText: local.extractedText,
        lowConfidenceTerms: local.lowConfidenceTerms,
        proposedCards: [],
      });
    } catch (convertError) {
      setError(
        convertError instanceof Error
          ? convertError.message
          : "Konversi gagal. Coba lagi."
      );
    } finally {
      setConverting(false);
      setScanStatus(null);
    }
  }, [applyResult, converting, courseValue, courses, file, newCourseName, topic]);

  const scrollToCards = useCallback(() => {
    window.setTimeout(
      () => cardsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      200
    );
  }, []);

  /**
   * Susun baris kartu usulan dari teks terkonfirmasi lewat generator
   * lokal (generateCardsFromText), lengkap dengan pembandingan terhadap
   * kartu yang sudah dimiliki pengguna (badge "Mirip kartu yang sudah
   * ada" + tombol Gabung).
   */
  const buildRowsFromText = useCallback(
    (confirmedText: string) => {
      const generated = generateCardsFromText(
        confirmedText,
        result?.lowConfidenceTerms ?? []
      );
      setRows(
        generated.map((card) => ({
          localId: nextRowId(),
          question: card.question,
          answer: card.answer,
          needsCheck: card.needsCheck,
          checked: true,
          editing: false,
          draftQuestion: card.question,
          draftAnswer: card.answer,
          mergeIntoId: null,
          match: findBestMatch(card.question, cards, courses),
        }))
      );
    },
    [cards, courses, result]
  );

  const handleAcceptText = useCallback(() => {
    buildRowsFromText(textValue);
    setTextAccepted(true);
    setEditingText(false);
    scrollToCards();
  }, [buildRowsFromText, scrollToCards, textValue]);

  const handleStartEditText = useCallback(() => {
    setTextDraft(textValue);
    setEditingText(true);
  }, [textValue]);

  const handleFinishEditText = useCallback(() => {
    const confirmed = textDraft.trim() || textValue;
    setTextValue(confirmed);
    setEditingText(false);
    setTextAccepted(true);
    // Teks baru (hasil suntingan) diolah ulang menjadi usulan kartu.
    buildRowsFromText(confirmed);
    scrollToCards();
  }, [buildRowsFromText, scrollToCards, textDraft, textValue]);

  const handleCancelEditText = useCallback(() => {
    setEditingText(false);
  }, []);

  const updateRow = useCallback(
    (localId: string, patch: Partial<ProposedCardRow>) => {
      setRows((current) =>
        current.map((row) => (row.localId === localId ? { ...row, ...patch } : row))
      );
    },
    []
  );

  const handleToggleChecked = useCallback(
    (localId: string) => {
      setRows((current) =>
        current.map((row) =>
          row.localId === localId ? { ...row, checked: !row.checked } : row
        )
      );
    },
    []
  );

  const handleStartEdit = useCallback((localId: string) => {
    setRows((current) =>
      current.map((row) =>
        row.localId === localId
          ? {
              ...row,
              editing: true,
              draftQuestion: row.question,
              draftAnswer: row.answer,
            }
          : row
      )
    );
  }, []);

  const handleFinishEdit = useCallback(
    (localId: string) => {
      setRows((current) =>
        current.map((row) => {
          if (row.localId !== localId) return row;
          const question = row.draftQuestion.trim() || row.question;
          const answer = row.draftAnswer.trim() || row.answer;
          return {
            ...row,
            question,
            answer,
            editing: false,
            // sudah diperiksa manual oleh mahasiswa
            needsCheck: false,
            match: row.mergeIntoId
              ? row.match
              : findBestMatch(question, cards, courses),
          };
        })
      );
    },
    [cards, courses]
  );

  const handleCancelEdit = useCallback((localId: string) => {
    setRows((current) =>
      current.map((row) =>
        row.localId === localId ? { ...row, editing: false } : row
      )
    );
  }, []);

  const handleDraftChange = useCallback(
    (localId: string, field: "question" | "answer", value: string) => {
      setRows((current) =>
        current.map((row) =>
          row.localId === localId
            ? field === "question"
              ? { ...row, draftQuestion: value }
              : { ...row, draftAnswer: value }
            : row
        )
      );
    },
    []
  );

  const handleToggleMerge = useCallback((localId: string) => {
    setRows((current) =>
      current.map((row) =>
        row.localId === localId && row.match
          ? {
              ...row,
              mergeIntoId: row.mergeIntoId ? null : row.match.cardId,
              checked: true,
            }
          : row
      )
    );
  }, []);

  const handleSave = useCallback(async () => {
    const selected = rows.filter((row) => row.checked);
    if (selected.length === 0 || saving) return;

    setSaving(true);
    try {
      let finalCourseId = "";
      let courseName = "";
      if (courseValue === NEW_COURSE_VALUE) {
        const created = await addCourse(
          newCourseName.trim(),
          examDate || undefined
        );
        finalCourseId = created.id;
        courseName = created.name;
      } else {
        const course = courses.find((c) => c.id === courseValue);
        if (!course) return;
        finalCourseId = course.id;
        courseName = course.name;
        if (examDate && examDate !== course.examDate) {
          updateCourse(course.id, { examDate });
        }
      }

      const cleanTopic = topic.trim() || "Materi baru";
      const newRows = selected.filter((row) => !row.mergeIntoId);
      const mergedRows = selected.filter((row) => row.mergeIntoId);

      if (newRows.length > 0) {
        // Kartu disimpan ke database (terikat userId akun ini) — state
        // lokal menerima kartu resmi dari server.
        await addCards(
          newRows.map((row) => ({
            courseId: finalCourseId,
            topic: cleanTopic,
            question: row.question,
            answer: row.answer,
            intervalDays: 1,
            nextReviewDate: todayISO(),
            correctCount: 0,
            wrongCount: 0,
            needsCheck: row.needsCheck,
            lastResponseSeconds: null,
          }))
        );
      }

      for (const row of mergedRows) {
        const oldCard = cards.find((c) => c.id === row.mergeIntoId);
        if (!oldCard) continue;
        updateCard(oldCard.id, {
          question: row.question,
          answer: row.answer,
          needsCheck: row.needsCheck,
          topic: oldCard.courseId === finalCourseId ? cleanTopic : oldCard.topic,
        });
      }

      const description =
        mergedRows.length > 0
          ? `${newRows.length} kartu baru dan ${mergedRows.length} kartu digabung masuk ke ${courseName}. Jadwal tinjau pertama: hari ini.`
          : `${newRows.length} kartu masuk ke ${courseName}. Jadwal tinjau pertama: hari ini.`;
      toast({ title: "Kartu tersimpan", description });

      resetForm();
      onNavigate("beranda");
    } catch (error) {
      toast({
        title: "Gagal menyimpan kartu",
        description:
          error instanceof Error
            ? error.message
            : "Server tidak merespons. Coba lagi sebentar.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }, [
    addCards,
    addCourse,
    cards,
    courseValue,
    courses,
    examDate,
    newCourseName,
    onNavigate,
    resetForm,
    rows,
    saving,
    toast,
    topic,
    updateCard,
    updateCourse,
  ]);

  const selectedCourse = courses.find((c) => c.id === courseValue);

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

      <Stepper step={step} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* ---------- Kolom kiri: input materi ---------- */}
        <Card className="gap-0 rounded-xl border-line p-5 shadow-xs sm:p-6">
          <AIBadge module={1} />
          <h2 className="mt-3 text-lg font-bold tracking-tight text-ink">
            Materi sumber
          </h2>

          <div
            role="button"
            tabIndex={0}
            aria-label="Area unggah file: tarik file ke sini atau tekan untuk memilih file"
            onClick={() => pickFileRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                pickFileRef.current?.click();
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              selectFile(event.dataTransfer.files?.[0] ?? null);
            }}
            className={cn(
              "mt-4 flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors",
              dragging
                ? "border-ai1 bg-ai1-soft"
                : "border-line bg-canvas hover:border-ai1/40"
            )}
          >
            {file ? (
              <div className="flex w-full items-center gap-3 text-left">
                <span
                  className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-line bg-card"
                  aria-hidden="true"
                >
                  {file.type.startsWith("image/") ? (
                    <ImageIcon className="size-5 text-ink-soft" />
                  ) : (
                    <FileText className="size-5 text-ink-soft" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {file.name}
                  </p>
                  <p className="text-xs text-ink-soft">
                    {formatBytes(file.size)} · siap dikonversi
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Hapus file terpilih"
                  onClick={(event) => {
                    event.stopPropagation();
                    clearFile();
                  }}
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-card text-ink-soft transition-colors hover:bg-shell hover:text-ink"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <>
                <ImagePlus className="size-8 text-ink-soft" aria-hidden="true" />
                <p className="text-sm font-medium text-ink-soft">
                  Tarik foto catatan, slide, atau PDF ke sini
                </p>
                <p className="text-xs text-ink-soft">
                  JPG, PNG, atau PDF · maks {MAX_FILE_MB} MB
                </p>
              </>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => pickFileRef.current?.click()}
              className="h-10 border-line"
            >
              <FileUp className="size-4" aria-hidden="true" />
              Pilih file
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => captureRef.current?.click()}
              className="h-10 border-line"
            >
              <Camera className="size-4" aria-hidden="true" />
              Ambil foto
            </Button>
          </div>

          <input
            ref={pickFileRef}
            type="file"
            accept="image/*,.pdf"
            className="hidden"
            onChange={(event) => {
              selectFile(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
          <input
            ref={captureRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(event) => {
              selectFile(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />

          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="upload-course" className="text-ink">
                Mata kuliah
              </Label>
              <Select value={courseValue} onValueChange={handleCourseChange}>
                <SelectTrigger
                  id="upload-course"
                  className="h-10 w-full border-line bg-card"
                >
                  <SelectValue placeholder="Pilih mata kuliah" />
                </SelectTrigger>
                <SelectContent>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name}
                    </SelectItem>
                  ))}
                  <SelectItem value={NEW_COURSE_VALUE}>
                    <span className="flex items-center gap-2">
                      <Plus className="size-3.5" aria-hidden="true" />
                      Tambah mata kuliah baru…
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {courseValue === NEW_COURSE_VALUE && (
              <div className="space-y-2">
                <Label htmlFor="upload-new-course" className="text-ink">
                  Nama mata kuliah baru
                </Label>
                <Input
                  id="upload-new-course"
                  value={newCourseName}
                  onChange={(event) => setNewCourseName(event.target.value)}
                  placeholder="mis. Statistika Dasar"
                  className="h-10 border-line bg-card"
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="upload-topic" className="text-ink">
                  Topik atau bab
                </Label>
                <Input
                  id="upload-topic"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  placeholder={
                    selectedCourse
                      ? `mis. bab dari ${selectedCourse.name}`
                      : "mis. Deadlock"
                  }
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
                  value={examDate}
                  onChange={(event) => setExamDate(event.target.value)}
                  className="h-10 border-line bg-card"
                />
              </div>
            </div>
          </div>

          <Button
            type="button"
            onClick={handleConvert}
            disabled={converting}
            className="mt-5 h-11 w-full rounded-lg bg-ai1 text-white hover:bg-ai1/90"
          >
            {converting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <ScanText className="size-4" aria-hidden="true" />
            )}
            {/* Saat konversi lokal berjalan, tombol menampilkan progres
                pemindaian (mis. "Memindai teks... 65%"). */}
            {converting
              ? (scanStatus ?? "Mengonversi…")
              : "Konversi ke teks"}
          </Button>

          {/* Status hijau tenang: pemrosesan lokal, tanpa API eksternal. */}
          <p
            role="status"
            className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
          >
            <ShieldCheck
              className="mt-0.5 size-3.5 shrink-0"
              aria-hidden="true"
            />
            Diproses langsung di browser · Tanpa API eksternal &amp; privasi
            materi terjaga
          </p>

          {error && (
            <p
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive"
            >
              <AlertTriangle
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              {error}
            </p>
          )}

          <p className="mt-3 text-xs leading-relaxed text-ink-soft">
            Materi hanya dipakai untuk belajarmu. Pastikan materi hanya
            digunakan untuk belajar pribadi dan kamu bisa menghapusnya kapan
            saja.
          </p>
        </Card>

        {/* ---------- Kolom kanan: hasil konversi ---------- */}
        <div ref={resultRef} className="scroll-mt-24">
          <ConversionResultPanel
            result={result}
            file={file}
            previewUrl={previewUrl}
            busy={converting}
            textValue={textValue}
            draftValue={textDraft}
            editingText={editingText}
            textAccepted={textAccepted}
            onDraftChange={setTextDraft}
            onStartEditText={handleStartEditText}
            onFinishEditText={handleFinishEditText}
            onCancelEditText={handleCancelEditText}
            onAcceptText={handleAcceptText}
            onReset={resetForm}
          />
        </div>
      </div>

      {/* ---------- Panel bawah: kartu yang diusulkan ---------- */}
      {result && (rows.length > 0 || step === 3) && (
        <div ref={cardsRef} className="scroll-mt-24">
          <ProposedCardsPanel
            rows={rows}
            saving={saving}
            active={step === 3}
            onToggleChecked={handleToggleChecked}
            onStartEdit={handleStartEdit}
            onFinishEdit={handleFinishEdit}
            onCancelEdit={handleCancelEdit}
            onDraftChange={handleDraftChange}
            onToggleMerge={handleToggleMerge}
            onCancelAll={resetForm}
            onSave={handleSave}
          />
        </div>
      )}
    </div>
  );
}
