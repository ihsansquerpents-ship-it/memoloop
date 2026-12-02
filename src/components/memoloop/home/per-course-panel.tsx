"use client";

import { CalendarDays, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatIndoShortDate } from "@/lib/dates";
import type { CourseStats } from "@/lib/stats";
import type { Course } from "@/lib/types";
import { cn } from "@/lib/utils";

export function PerCoursePanel({
  courses,
  stats,
  onAddMaterial,
}: {
  courses: Course[];
  stats: Record<string, CourseStats>;
  onAddMaterial: () => void;
}) {
  return (
    <Card className="gap-0 rounded-xl border-line p-5 shadow-xs sm:p-6">
      <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft">
        PER MATA KULIAH
      </p>

      {courses.length === 0 && (
        <p className="mt-3 text-sm text-ink-soft">
          Belum ada mata kuliah. Tambahkan lewat tab Unggah.
        </p>
      )}

      <ul className="mt-3 divide-y divide-line">
        {courses.map((course) => {
          const stat = stats[course.id];
          return (
            <li key={course.id} className="py-4 first:pt-1 last:pb-1">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <p className="text-sm font-semibold text-ink">{course.name}</p>
                <p className="text-xs text-ink-soft">
                  <span className="font-semibold text-ink">
                    {stat?.dueCount ?? 0}
                  </span>{" "}
                  jatuh tempo
                </p>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-soft">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                {!course.examDate ? (
                  <span>Belum ada jadwal ujian</span>
                ) : stat?.daysToExam !== null &&
                  stat?.daysToExam !== undefined ? (
                  <span
                    className={cn(
                      stat.daysToExam <= 7 && "font-semibold text-ink"
                    )}
                  >
                    Ujian {formatIndoShortDate(course.examDate)}
                    {stat.daysToExam === 0
                      ? " · hari ini"
                      : ` · ${stat.daysToExam} hari lagi`}
                  </span>
                ) : (
                  <span>Ujian {formatIndoShortDate(course.examDate)} · lewat</span>
                )}
              </div>
              <div
                className="mt-2.5 h-1.5 w-full rounded-full bg-shell"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={stat?.masteryPercent ?? 0}
                aria-label={`Penguasaan ${course.name}`}
              >
                <div
                  className="h-full rounded-full bg-ink/80 transition-[width] duration-500"
                  style={{ width: `${stat?.masteryPercent ?? 0}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-ink-soft">
                Penguasaan {stat?.masteryPercent ?? 0}% ·{" "}
                {stat?.masteredCards ?? 0} dari {stat?.totalCards ?? 0} kartu
                sudah di interval 7+ hari
              </p>
            </li>
          );
        })}
      </ul>

      <Button
        type="button"
        variant="outline"
        onClick={onAddMaterial}
        className="mt-4 h-10 w-full border-line bg-card text-ink hover:bg-shell hover:text-ink"
      >
        <Plus className="size-4" aria-hidden="true" />
        Tambah materi baru
      </Button>
    </Card>
  );
}
