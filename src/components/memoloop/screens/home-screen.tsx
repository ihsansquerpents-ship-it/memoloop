"use client";

import { useMemo } from "react";
import { ArrowRight } from "lucide-react";

import { PerCoursePanel } from "@/components/memoloop/home/per-course-panel";
import { RecommendationPanel } from "@/components/memoloop/home/recommendation-panel";
import { RetentionPanel } from "@/components/memoloop/home/retention-panel";
import { PrivacyStrip } from "@/components/memoloop/privacy-strip";
import { SummaryCards } from "@/components/memoloop/home/summary-cards";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatIndoFullDate, todayISO } from "@/lib/dates";
import { buildDailyRecommendations } from "@/lib/recommendations";
import {
  computeCourseStats,
  computeReviewedToday,
  computeRetention,
} from "@/lib/stats";
import { useMemoLoopStore } from "@/lib/store";
import type { RecommendationStatus, TabKey } from "@/lib/types";

export function HomeScreen({
  onNavigate,
  onOpenPrivacy,
}: {
  onNavigate: (tab: TabKey) => void;
  onOpenPrivacy: () => void;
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
  const { toast } = useToast();

  const today = todayISO();

  const dueCards = useMemo(
    () => cards.filter((card) => card.nextReviewDate <= today),
    [cards, today]
  );
  const overdueCards = useMemo(
    () => cards.filter((card) => card.nextReviewDate < today),
    [cards, today]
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

  const handleDecide = (
    id: string,
    status: RecommendationStatus,
    cardCount: number
  ) => {
    setRecommendationDecision(id, { status, cardCount });

    const rec = recommendations.find((r) => r.id === id);
    const label = rec ? `${rec.courseName} · ${rec.topic}` : "topik ini";

    if (status === "accepted") {
      toast({
        title: "Rekomendasi diterima",
        description: `${label} masuk ke rencana belajarmu hari ini.`,
      });
    } else if (status === "modified") {
      toast({
        title: "Rekomendasi diubah",
        description: `${label} dijadwalkan ${cardCount} kartu sesuai pilihanmu.`,
      });
    } else if (status === "rejected") {
      toast({
        title: "Rekomendasi ditolak",
        description: "Tidak apa-apa — kamu yang memegang kendali belajarmu.",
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
          onClick={() => onNavigate("tinjau")}
          className="h-11 rounded-lg px-5"
        >
          Mulai tinjau hari ini
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </header>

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
