"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import {
  BellRing,
  BookOpen,
  Check,
  Database,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Loader2,
  LogOut,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
  UserX,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import {
  readGeminiKey,
  removeGeminiKey,
  saveGeminiKey,
} from "@/lib/gemini-key";
import { useMemoLoopStore } from "@/lib/store";
import type { Course } from "@/lib/types";
import { cn } from "@/lib/utils";

const TARGET_OPTIONS = [10, 15, 20, 25, 30, 40, 50];

/**
 * Isi modal dirender sebagai komponen terpisah: setiap kali modal dibuka,
 * komponen ini terpasang ulang sehingga draf form selalu segar dari store —
 * tanpa perlu setState di dalam effect.
 *
 * Sejak fase multi-user: seluruh kontrol terhubung ke database akun
 * (profil, pengingat, jadwal ujian, hapus kartu per mata kuliah, reset
 * riwayat belajar) ditambah tombol Keluar dan hapus akun permanen.
 */
export function PrivacyModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="scroll-slim max-h-[88vh] overflow-y-auto rounded-xl border-line sm:max-w-lg">
        <PrivacyFormBody onOpenChange={onOpenChange} />
      </DialogContent>
    </Dialog>
  );
}

function PrivacyFormBody({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void;
}) {
  const profile = useMemoLoopStore((s) => s.profile);
  const user = useMemoLoopStore((s) => s.user);
  const courses = useMemoLoopStore((s) => s.courses);
  const cards = useMemoLoopStore((s) => s.cards);
  const updateProfile = useMemoLoopStore((s) => s.updateProfile);
  const updateCourse = useMemoLoopStore((s) => s.updateCourse);
  const deleteCardsOfCourse = useMemoLoopStore((s) => s.deleteCardsOfCourse);
  const resetProgress = useMemoLoopStore((s) => s.resetProgress);
  const deleteAccount = useMemoLoopStore((s) => s.deleteAccount);
  const { toast } = useToast();

  const [name, setName] = useState(profile.name);
  const [dailyTarget, setDailyTarget] = useState(String(profile.dailyTarget));
  const [reminderTime, setReminderTime] = useState(profile.reminderTime);
  const [reminderActive, setReminderActive] = useState(profile.reminderActive);
  const [examDates, setExamDates] = useState<Record<string, string>>(() =>
    Object.fromEntries(courses.map((course) => [course.id, course.examDate]))
  );
  const [courseToWipe, setCourseToWipe] = useState<Course | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Gemini API Key (AI 1) — tersimpan lokal di perangkat pengguna.
  const [geminiKeyDraft, setGeminiKeyDraft] = useState("");
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [geminiKeySaved, setGeminiKeySaved] = useState(() =>
    Boolean(readGeminiKey())
  );

  const cardCountOf = (courseId: string) =>
    cards.filter((card) => card.courseId === courseId).length;

  const handleSave = () => {
    const trimmedName = name.trim() || "Mahasiswa";
    const target = Number.parseInt(dailyTarget, 10);

    updateProfile({
      name: trimmedName,
      dailyTarget:
        Number.isFinite(target) && target > 0 ? target : profile.dailyTarget,
      reminderTime,
      reminderActive,
    });

    for (const course of courses) {
      const nextDate = examDates[course.id];
      if (nextDate && nextDate !== course.examDate) {
        updateCourse(course.id, { examDate: nextDate });
      }
    }

    toast({
      title: "Perubahan disimpan",
      description:
        "Profil, pengingat, dan jadwal ujian sudah diperbarui di akunmu.",
    });
    onOpenChange(false);
  };

  const handleWipeCourse = () => {
    if (!courseToWipe) return;
    deleteCardsOfCourse(courseToWipe.id);
    toast({
      title: "Kartu dihapus",
      description: `Semua kartu ${courseToWipe.name} dan riwayatnya sudah dihapus dari akunmu.`,
    });
    setCourseToWipe(null);
  };

  const handleReset = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      const ok = await resetProgress();
      if (ok) {
        setConfirmReset(false);
        onOpenChange(false);
        toast({
          title: "Riwayat belajar direset",
          description:
            "Seluruh riwayat tinjauan dihapus dan statistik kartu kembali ke awal. Materimu tetap tersimpan.",
        });
      }
    } finally {
      setResetting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deletingAccount) return;
    setDeletingAccount(true);
    try {
      const ok = await deleteAccount();
      if (ok) {
        // Akun + seluruh datanya sudah terhapus di server — akhiri sesi.
        await signOut({ callbackUrl: "/login" });
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await signOut({ callbackUrl: "/login" });
    } finally {
      setLoggingOut(false);
    }
  };

  const handleSaveGeminiKey = () => {
    const trimmed = geminiKeyDraft.trim();
    if (!trimmed) {
      toast({
        title: "Key masih kosong",
        description:
          "Tempel dulu Gemini API Key kamu di kolom ini, lalu tekan Simpan Key.",
        variant: "destructive",
      });
      return;
    }
    const ok = saveGeminiKey(trimmed);
    if (!ok) {
      toast({
        title: "Gagal menyimpan key",
        description:
          "Browser memblokir penyimpanan lokal. Matikan mode privat lalu coba lagi.",
        variant: "destructive",
      });
      return;
    }
    setGeminiKeySaved(true);
    setGeminiKeyDraft("");
    toast({
      title: "Gemini API Key tersimpan",
      description:
        "AI 1 akan memakai key ini dari perangkat ini setiap kali kamu menekan Konversi ke teks di tab Unggah.",
    });
  };

  const handleRemoveGeminiKey = () => {
    removeGeminiKey();
    setGeminiKeySaved(false);
    setGeminiKeyDraft("");
    toast({
      title: "Key dihapus",
      description:
        "Konversi materi kembali memakai contoh realistis sampai kamu memasang key baru.",
    });
  };

  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle className="flex items-center gap-2 text-lg font-bold text-ink">
          <ShieldCheck className="size-5 text-ink-soft" aria-hidden="true" />
          Profil dan privasi
        </DialogTitle>
        <DialogDescription className="text-sm leading-relaxed text-ink-soft">
          Atur identitas, kebiasaan belajar, dan kendali datamu. Semua data
          tersimpan aman di akun {user?.email ?? "kamu"} dan terisolasi dari
          mahasiswa lain.
        </DialogDescription>
      </DialogHeader>

      <section aria-labelledby="privasi-profil" className="space-y-4">
        <h3
          id="privasi-profil"
          className="flex items-center gap-2 text-sm font-semibold text-ink"
        >
          <UserRound className="size-4 text-ink-soft" aria-hidden="true" />
          Profil belajar
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="profile-name" className="text-ink">
              Nama
            </Label>
            <Input
              id="profile-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nama kamu"
              className="h-10 border-line bg-card"
              maxLength={40}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="profile-target" className="text-ink">
              Target harian
            </Label>
            <Select value={dailyTarget} onValueChange={setDailyTarget}>
              <SelectTrigger
                id="profile-target"
                className="h-10 w-full border-line bg-card"
              >
                <SelectValue placeholder="Pilih target" />
              </SelectTrigger>
              <SelectContent>
                {TARGET_OPTIONS.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option} kartu / hari
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      <section aria-labelledby="privasi-pengingat" className="space-y-3">
        <h3
          id="privasi-pengingat"
          className="flex items-center gap-2 text-sm font-semibold text-ink"
        >
          <BellRing className="size-4 text-ink-soft" aria-hidden="true" />
          Pengingat belajar
        </h3>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            <Switch
              id="reminder-switch"
              checked={reminderActive}
              onCheckedChange={setReminderActive}
              aria-label="Aktifkan pengingat belajar"
            />
            <Label htmlFor="reminder-switch" className="cursor-pointer text-ink">
              Aktif
            </Label>
          </div>
          <div className="space-y-1">
            <Label htmlFor="reminder-time" className="sr-only">
              Jam pengingat
            </Label>
            <Input
              id="reminder-time"
              type="time"
              value={reminderTime}
              onChange={(event) => setReminderTime(event.target.value)}
              className="h-10 w-32 border-line bg-card"
            />
          </div>
          <p className="text-xs text-ink-soft">
            AI mengingatkan di jam yang biasanya kamu belajar.
          </p>
        </div>
      </section>

      <section aria-labelledby="privasi-gemini" className="space-y-3">
        <h3
          id="privasi-gemini"
          className="flex items-center gap-2 text-sm font-semibold text-ink"
        >
          <KeyRound className="size-4 text-ink-soft" aria-hidden="true" />
          Gemini API Key
        </h3>
        <p className="text-xs leading-relaxed text-ink-soft">
          Key dipakai AI 1 untuk membaca foto/PDF materimu dengan Gemini
          sungguhan. Key hanya tersimpan di perangkat ini; saat kamu menekan
          Konversi ke teks, key dikirim langsung dari browsermu ke Google
          Gemini — tidak pernah tersimpan atau melewati server MemoLoop.
          Dapatkan key gratis di Google AI Studio.
        </p>
        <div className="flex flex-wrap items-stretch gap-2">
          <div className="relative min-w-0 flex-1 basis-full sm:basis-auto">
            <Input
              id="gemini-key"
              type={showGeminiKey ? "text" : "password"}
              value={geminiKeyDraft}
              onChange={(event) => setGeminiKeyDraft(event.target.value)}
              placeholder={
                geminiKeySaved
                  ? "Key tersimpan — ketik key baru untuk mengganti"
                  : "mis. AIzaSy…"
              }
              autoComplete="off"
              spellCheck={false}
              maxLength={200}
              aria-label="Gemini API Key"
              className="h-10 border-line bg-card pr-11 font-mono text-sm"
            />
            <button
              type="button"
              onClick={() => setShowGeminiKey((value) => !value)}
              aria-label={showGeminiKey ? "Sembunyikan key" : "Tampilkan key"}
              aria-pressed={showGeminiKey}
              className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-shell hover:text-ink"
            >
              {showGeminiKey ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>
          <Button
            type="button"
            onClick={handleSaveGeminiKey}
            disabled={!geminiKeyDraft.trim()}
            className="h-10 shrink-0"
          >
            <Save className="size-4" aria-hidden="true" />
            Simpan Key
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleRemoveGeminiKey}
            disabled={!geminiKeySaved}
            className="h-10 shrink-0 border-line bg-card text-ink hover:bg-shell"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Hapus Key
          </Button>
        </div>
        <p
          aria-live="polite"
          className={cn(
            "flex items-start gap-1.5 text-xs font-medium",
            geminiKeySaved ? "text-emerald-700" : "text-ink-soft"
          )}
        >
          {geminiKeySaved ? (
            <>
              <Check
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              Key tersimpan di perangkat ini — AI 1 memakai Gemini saat
              konversi materi.
            </>
          ) : (
            <>
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              Belum ada key tersimpan — konversi materi memakai contoh
              realistis sampai key dipasang.
            </>
          )}
        </p>
      </section>

      <section aria-labelledby="privasi-matkul" className="space-y-3">
        <h3
          id="privasi-matkul"
          className="flex items-center gap-2 text-sm font-semibold text-ink"
        >
          <BookOpen className="size-4 text-ink-soft" aria-hidden="true" />
          Mata kuliah &amp; jadwal ujian
        </h3>
        <ul className="space-y-3">
          {courses.map((course) => (
            <li
              key={course.id}
              className="rounded-lg border border-line bg-card p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink">{course.name}</p>
                <p className="text-xs text-ink-soft">
                  {cardCountOf(course.id)} kartu tersimpan
                </p>
              </div>
              <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
                <div className="space-y-1">
                  <Label
                    htmlFor={`exam-${course.id}`}
                    className="text-xs text-ink-soft"
                  >
                    Tanggal ujian
                  </Label>
                  <Input
                    id={`exam-${course.id}`}
                    type="date"
                    value={examDates[course.id] ?? course.examDate}
                    onChange={(event) =>
                      setExamDates((prev) => ({
                        ...prev,
                        [course.id]: event.target.value,
                      }))
                    }
                    className="h-10 w-44 border-line bg-card"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={cardCountOf(course.id) === 0}
                  onClick={() => setCourseToWipe(course)}
                  className="h-9 border-destructive/30 text-destructive hover:bg-destructive/5 hover:text-destructive"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Hapus kartu
                </Button>
              </div>
            </li>
          ))}
          {courses.length === 0 && (
            <li className="rounded-lg border border-dashed border-line bg-canvas p-4 text-center text-xs text-ink-soft">
              Belum ada mata kuliah — unggah materi pertamamu dari tab Unggah.
            </li>
          )}
        </ul>
      </section>

      <section aria-labelledby="privasi-data" className="space-y-3">
        <h3
          id="privasi-data"
          className="flex items-center gap-2 text-sm font-semibold text-ink"
        >
          <Database className="size-4 text-ink-soft" aria-hidden="true" />
          Data &amp; privasi
        </h3>
        <ul className="space-y-1.5 rounded-lg border border-line bg-canvas p-3 text-xs leading-relaxed text-ink-soft">
          <li>
            · Catatan dan riwayat belajarmu tersimpan aman di akun saya,
            terisolasi dari mahasiswa lain.
          </li>
          <li>· Rekomendasi tidak membandingkan kamu dengan mahasiswa lain.</li>
          <li>
            · Data bisa diedit atau dihapus kapan saja, sepenuhnya di bawah
            kendalimu.
          </li>
        </ul>
        <div className="space-y-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmReset(true)}
            className="h-10 w-full border-destructive/30 text-destructive hover:bg-destructive/5 hover:text-destructive"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Reset riwayat belajar
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmDeleteAccount(true)}
            className="h-10 w-full border-destructive/30 text-destructive hover:bg-destructive/5 hover:text-destructive"
          >
            <UserX className="size-4" aria-hidden="true" />
            Hapus akun secara permanen
          </Button>
        </div>
      </section>

      <DialogFooter className="gap-2 border-t border-line pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleLogout()}
          disabled={loggingOut}
          className="h-10 border-line bg-card text-ink hover:bg-shell"
        >
          {loggingOut ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="size-4" aria-hidden="true" />
          )}
          Keluar
        </Button>
        <div className="flex flex-1 flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-10 border-line bg-card text-ink hover:bg-shell"
          >
            Tutup
          </Button>
          <Button type="button" onClick={handleSave} className="h-10 px-5">
            Simpan perubahan
          </Button>
        </div>
      </DialogFooter>

      <AlertDialog
        open={courseToWipe !== null}
        onOpenChange={(value) => {
          if (!value) setCourseToWipe(null);
        }}
      >
        <AlertDialogContent className="rounded-xl border-line">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-ink">
              Hapus semua kartu {courseToWipe?.name}?
            </AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              {cardCountOf(courseToWipe?.id ?? "")} kartu beserta riwayat
              tinjauannya akan dihapus permanen. Mata kuliah dan jadwal ujiannya
              tetap tersimpan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-line bg-card text-ink hover:bg-shell">
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleWipeCourse}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Ya, hapus kartu
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent className="rounded-xl border-line">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-ink">
              Reset riwayat belajar?
            </AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              Semua riwayat tinjauan akan dihapus dan statistik kartu
              dikembalikan ke awal (interval 1 hari, jadwal tinjau hari ini).
              Materi, mata kuliah, dan pengaturan akunmu tetap tersimpan.
              Tindakan ini tidak bisa dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-line bg-card text-ink hover:bg-shell">
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleReset();
              }}
              disabled={resetting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {resetting && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              Ya, reset riwayat
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={confirmDeleteAccount}
        onOpenChange={setConfirmDeleteAccount}
      >
        <AlertDialogContent className="rounded-xl border-line">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-ink">
              Hapus akun secara permanen?
            </AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              Akun {user?.email ?? "kamu"} beserta seluruh mata kuliah, kartu,
              jadwal ujian, dan riwayat belajarmu akan dihapus permanen dari
              server MemoLoop. Tindakan ini tidak bisa dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-line bg-card text-ink hover:bg-shell">
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleDeleteAccount();
              }}
              disabled={deletingAccount}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deletingAccount && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              Ya, hapus akun saya
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
