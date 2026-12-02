"use client";

import { Repeat, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { TabKey } from "@/lib/types";
import { cn } from "@/lib/utils";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "beranda", label: "Beranda" },
  { key: "unggah", label: "Unggah" },
  { key: "tinjau", label: "Tinjau" },
];

export function Navbar({
  activeTab,
  onTabChange,
  onOpenPrivacy,
  userName,
}: {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
  onOpenPrivacy: () => void;
  /** Nama pengguna aktif dari sesi — ditampilkan pada sapaan navbar. */
  userName: string;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur supports-[backdrop-filter]:bg-canvas/75">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-ink text-white"
            aria-hidden="true"
          >
            <Repeat className="size-4" />
          </span>
          <span className="truncate text-lg font-extrabold tracking-tight text-ink">
            MemoLoop
          </span>
        </div>

        <nav
          role="tablist"
          aria-label="Navigasi utama"
          className="flex h-full items-stretch"
        >
          {TABS.map((tab) => {
            const isActive = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onTabChange(tab.key)}
                className={cn(
                  "flex min-h-11 items-center border-b-2 px-3 text-sm font-medium transition-colors sm:px-4",
                  isActive
                    ? "-mb-px border-ink text-ink"
                    : "border-transparent text-ink-soft hover:text-ink"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <p
          className="hidden shrink-0 truncate text-sm text-ink-soft lg:block"
          aria-live="polite"
        >
          Halo, <span className="font-semibold text-ink">{userName}</span>
        </p>

        <Button
          type="button"
          variant="outline"
          onClick={onOpenPrivacy}
          aria-label="Buka pengaturan profil dan privasi"
          className="h-11 shrink-0 rounded-full border-line px-3 text-[13px] font-medium text-ink hover:bg-shell hover:text-ink sm:h-10 sm:px-4"
        >
          <ShieldCheck className="size-4 text-ink-soft" aria-hidden="true" />
          <span className="hidden sm:inline">Profil dan privasi</span>
          <span className="sm:hidden">Profil</span>
        </Button>
      </div>
    </header>
  );
}
