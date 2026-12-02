"use client";

import { useState } from "react";
import { AlertTriangle, SquarePen } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useMemoLoopStore } from "@/lib/store";
import type { Flashcard } from "@/lib/types";

/**
 * Modal editor kartu (kendali pengguna AI 2): memperbaiki teks pertanyaan
 * atau jawaban kartu yang sedang ditinjau. Perubahan langsung tersimpan
 * ke store dan tampil di sesi berjalan.
 */
export function EditCardDialog({
  open,
  onOpenChange,
  card,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: Flashcard | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl border-line sm:max-w-lg">
        {card && <EditCardBody card={card} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function EditCardBody({
  card,
  onDone,
}: {
  card: Flashcard;
  onDone: () => void;
}) {
  const updateCard = useMemoLoopStore((s) => s.updateCard);
  const { toast } = useToast();
  const [question, setQuestion] = useState(card.question);
  const [answer, setAnswer] = useState(card.answer);

  const questionValid = question.trim().length > 0;
  const answerValid = answer.trim().length > 0;

  const handleSave = () => {
    if (!questionValid || !answerValid) {
      toast({
        title: "Teks belum lengkap",
        description:
          "Pertanyaan dan jawaban tidak boleh kosong agar kartu tetap bisa ditinjau.",
      });
      return;
    }
    updateCard(card.id, { question: question.trim(), answer: answer.trim() });
    toast({
      title: "Kartu diperbarui",
      description: "Perubahan langsung tampil di sesi tinjau ini.",
    });
    onDone();
  };

  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle className="flex items-center gap-2 text-lg font-bold text-ink">
          <SquarePen className="size-5 text-ink-soft" aria-hidden="true" />
          Edit kartu
        </DialogTitle>
        <DialogDescription className="text-sm leading-relaxed text-ink-soft">
          Perbaiki teks kartu ini bila ada yang keliru — kamu memegang kendali
          penuh atas isi materimu.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        {card.needsCheck && (
          <p className="flex items-start gap-2 rounded-lg border border-ai2/25 bg-ai2-soft px-3 py-2 text-xs leading-relaxed text-ai2">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            Kartu ini ditandai &quot;perlu dicek&quot; — periksa ulang jawabannya
            sebelum menyimpan.
          </p>
        )}

        <div className="space-y-2">
          <Label htmlFor="edit-question" className="text-ink">
            Pertanyaan
          </Label>
          <Textarea
            id="edit-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            rows={3}
            maxLength={400}
            className="resize-none border-line bg-card text-base leading-relaxed"
            aria-invalid={!questionValid}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="edit-answer" className="text-ink">
            Jawaban
          </Label>
          <Textarea
            id="edit-answer"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            rows={4}
            maxLength={600}
            className="resize-none border-line bg-card text-base leading-relaxed"
            aria-invalid={!answerValid}
          />
        </div>
      </div>

      <DialogFooter className="gap-2 border-t border-line pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onDone}
          className="h-10 rounded-lg border-line bg-card text-ink hover:bg-shell"
        >
          Batal
        </Button>
        <Button
          type="button"
          onClick={handleSave}
          disabled={!questionValid || !answerValid}
          className="h-10 rounded-lg px-5"
        >
          Simpan kartu
        </Button>
      </DialogFooter>
    </>
  );
}
