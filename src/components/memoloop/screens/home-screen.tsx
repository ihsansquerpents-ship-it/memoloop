"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";

import { PerCoursePanel } from "@/components/memoloop/home/per-course-panel";
import { RecommendationPanel } from "@/components/memoloop/home/recommendation-panel";
import { ReminderBanner } from "@/components/memoloop/home/reminder-banner";
import { RetentionPanel } from "@/components/memoloop/home/retention-panel";
import { OnboardingEmpty } from "@/components/memoloop/home/onboarding-empty";
import { PrivacyStrip } from "@/components/memoloop/privacy-strip";
import { SummaryCards } from "@/components/memoloop/home/summary-cards";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatIndoFullDate, todayISO } from "@/lib/dates";
import { buildDailyRecommendations } from "@/lib/recommendations";
import {
  buildDueQueue,
  computeCourseStats,
  computeReviewedToday,
  computeRetention,
} from "@/lib/stats";
import { useMemoLoopStore } from "@/lib/store";
import type {
  Recommendation,
  RecommendationStatus,
  TabKey,
} from "@/lib/types";

/** "19:30" -> menit sejak tengah malam. */
function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
  return hours * 60 + minutes;
}

export function HomeScreen({
  onNavigate,
  onOpenPrivacy,
  onStartSession,
}: {
  onNavigate: (tab: TabKey) => void;
  onOpenPrivacy: () => void;
  /** Buka Sesi tinjau terfilter dengan kartu (dan label sumber) tertentu. */
  onStartSession: (cardIds: string[], label: string) => void;
}) {
  const profile = useMemoLoopStore((s) => s.profile);
  const courses = useMemoLoopStore((s) => s.courses);
  const cards = useMemoLoopStore((s) => s.cards);
  const logs = useMemoLoopStore((s) => s.logs);
  const recommendationState = useMemoLoopStore((s) => s.recommendationState);
  const setRecommendationDecision = useMemoLoopStore(
    (s) => s.setRecommendationDecision
  );
  const updateProfile = useMemoLoopStore((s) => s.updateProfile);
  const loadDemoMaterial = useMemoLoopStore((s) => s.loadDemoMaterial);
  const { toast } = useToast();

  const today = todayISO();

  /** Menit sejak tengah malam saat ini — diperbarui tiap 30 detik. */
  const [nowMinutes, setNowMinutes] = useState<number | null>(null);
  const [reminderDismissed, setReminderDismissed] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setNowMinutes(now.getHours() * 60 + now.getMinutes());
    };
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const dueCards = useMemo(
    () => cards.filter((card) => card.nextReviewDate <= today),
    [cards, today]
  );
  const overdueCards = useMemo(
    () => cards.filter((card) => card.nextReviewDate < today),
    [cards, today]
  );
  const dueQueueIds = useMemo(
    () => buildDueQueue(courses, cards, today).map((item) => item.card.id),
    [courses, cards, today]
  );

  const nearestExam = useMemo(() => {
    const upcoming = courses
      .map((course) => ({
        name: course.name,
        days: Math.round(
          (Date.parse(course.examDate) - Date.parse(today)) / 86_400_000
        ),
      }))
      .filter((exam) => exam.days >= 0)
      .sort((a, b) => a.days - b.days);
    return upcoming[0] ?? null;
  }, [courses, today]);

  const reviewedToday = useMemo(
    () => computeReviewedToday(logs, today),
    [logs, today]
  );
  const retention = useMemo(() => computeRetention(logs), [logs]);
  const recommendations = useMemo(
    () => buildDailyRecommendations(courses, cards, today),
    [courses, cards, today]
  );
  const courseStats = useMemo(() => {
    const record: Record<string, ReturnType<typeof computeCourseStats>> = {};
    for (const course of courses) {
      record[course.id] = computeCourseStats(course, cards, today);
    }
    return record;
  }, [courses, cards, today]);

  const decisions =
    recommendationState.date === today ? recommendationState.decisions : {};

  const showReminderBanner =
    profile.reminderActive &&
    !reminderDismissed &&
    nowMinutes !== null &&
    nowMinutes > timeToMinutes(profile.reminderTime) &&
    dueCards.length > 0;

  /** Tombol "Mulai tinjau hari ini" / "Mulai sekarang": seluruh kartu
   *  jatuh tempo hari ini, terurut paling mendesak. */
  const startAllDueSession = () => {
    if (dueQueueIds.length === 0) return;
    onStartSession(dueQueueIds, "kartu jatuh tempo hari ini");
  };

  /** Terima / Ubah lalu mulai: catat keputusan + buka sesi terfilter topik. */
  const handleStartRecommendation = (
    rec: Recommendation,
    cardCount: number,
    status: RecommendationStatus
  ) => {
    const clamped = Math.max(1, Math.min(cardCount, rec.cardIds.length));
    setRecommendationDecision(rec.id, { status, cardCount: clamped });

    const ids = rec.cardIds.slice(0, clamped);
    if (ids.length === 0) return;

    onStartSession(ids, `${rec.courseName} · ${rec.topic}`);
    toast({
      title: status === "accepted" ? "Rekomendasi diterima" : "Rekomendasi diubah",
      description: `${ids.length} kartu ${rec.topic} dimuat ke Sesi tinjau. Selamat belajar!`,
    });
  };

  const handleDecide = (
    id: string,
    status: RecommendationStatus,
    cardCount: number
  ) => {
    setRecommendationDecision(id, { status, cardCount });

    const rec = recommendations.find((r) => r.id === id);
    const label = rec ? `${rec.courseName} · ${rec.topic}` : "topik ini";

    if (status === "rejected") {
      toast({
        title: "Rekomendasi ditolak",
        description: `${label} disembunyikan hari ini — topik prioritas berikutnya naik menggantikannya.`,
      });
    } else if (status === "pending") {
      toast({
        title: "Keputusan dibatalkan",
        description: `${label} kembali menjadi saran menunggu keputusanmu.`,
      });
    }
  };

  const handleToggleReminder = (active: boolean) => {
    updateProfile({ reminderActive: active });
    toast({
      title: active ? "Pengingat diaktifkan" : "Pengingat dimatikan",
      description: active
        ? `AI akan mengingatkanmu belajar tiap hari sekitar jam ${profile.reminderTime.replace(":", ".")}.`
        : "Kamu bisa mengaktifkannya kembali kapan saja.",
    });
  };

  /** Muat 2 mata kuliah contoh + kartu jatuh tempo ke akun kosong. */
  const handleLoadDemo = async () => {
    if (demoLoading) return;
    setDemoLoading(true);
    try {
      const ok = await loadDemoMaterial();
      if (ok) {
        toast({
          title: "Materi contoh dimuat",
          description:
            "Dua mata kuliah dengan kartu jatuh tempo kini tersedia di akunmu. Selamat mencoba!",
        });
      }
    } finally {
      setDemoLoading(false);
    }
  };

  // Onboarding: akun baru tanpa materi — dua pilihan aksi pertama.
  if (courses.length === 0) {
    return (
      <div className="space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Halo, {profile.name}
            </h1>
            <p className="mt-1 text-sm text-ink-soft">
              {formatIndoFullDate(today)} · Selamat datang di MemoLoop.
            </p>
          </div>
        </header>

        <OnboardingEmpty
          onStartUpload={() => onNavigate("unggah")}
          onLoadDemo={() => void handleLoadDemo()}
          loadingDemo={demoLoading}
        />

        <PrivacyStrip onOpenPrivacy={onOpenPrivacy} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Halo, {profile.name}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            {formatIndoFullDate(today)} · Ini rencana belajarmu hari ini.
          </p>
        </div>
        <Button
          type="button"
          size="lg"
          onClick={startAllDueSession}
          disabled={dueCards.length === 0}
          className="h-11 rounded-lg px-5"
        >
          Mulai tinjau hari ini
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </header>

      {showReminderBanner && (
        <ReminderBanner
          dueCount={dueCards.length}
          reminderTime={profile.reminderTime}
          onStart={startAllDueSession}
          onDismiss={() => setReminderDismissed(true)}
        />
      )}

      <SummaryCards
        dueCount={dueCards.length}
        overdueCount={overdueCards.length}
        nearestExam={nearestExam}
        reviewedToday={reviewedToday}
        dailyTarget={profile.dailyTarget}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <RecommendationPanel
          recommendations={recommendations}
          decisions={decisions}
          onDecide={handleDecide}
          onStart={handleStartRecommendation}
          reminderActive={profile.reminderActive}
          reminderTime={profile.reminderTime}
          onToggleReminder={handleToggleReminder}
        />

        <div className="space-y-6">
          <RetentionPanel retention={retention} />
          <PerCoursePanel
            courses={courses}
            stats={courseStats}
            onAddMaterial={() => onNavigate("unggah")}
          />
        </div>
      </div>

      <PrivacyStrip onOpenPrivacy={onOpenPrivacy} />
    </div>
  );
}
