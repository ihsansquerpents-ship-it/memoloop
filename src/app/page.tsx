"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Repeat } from "lucide-react";

import { Navbar } from "@/components/memoloop/navbar";
import { PrivacyModal } from "@/components/memoloop/privacy-modal";
import { HomeScreen } from "@/components/memoloop/screens/home-screen";
import { ReviewScreen } from "@/components/memoloop/screens/review-screen";
import { UploadScreen } from "@/components/memoloop/screens/upload-screen";
import { useMemoLoopStore } from "@/lib/store";
import type { SessionIntent, TabKey } from "@/lib/types";

function Splash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas">
      <span
        className="flex size-12 items-center justify-center rounded-xl bg-ink text-white"
        aria-hidden="true"
      >
        <Repeat className="size-6 animate-pulse" />
      </span>
      <p className="text-lg font-extrabold tracking-tight text-ink">MemoLoop</p>
      <div className="space-y-2" aria-hidden="true">
        <div className="h-3 w-48 animate-pulse rounded-full bg-shell" />
        <div className="h-3 w-36 animate-pulse rounded-full bg-shell" />
      </div>
      <p className="sr-only">Memuat data belajarmu…</p>
    </div>
  );
}

export default function Page() {
  const [tab, setTab] = useState<TabKey>("beranda");
  const [privacyOpen, setPrivacyOpen] = useState(false);
  /** Sesi terfilter yang menunggu dibuka di tab Tinjau (dari Beranda). */
  const [sessionIntent, setSessionIntent] = useState<SessionIntent | null>(null);
  // Gerbang hidrasi: snapshot server "false", snapshot klien "true" —
  // konten hanya dirender setelah hidrasi client selesai agar tidak ada
  // ketidakcocokan data localStorage.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const hasHydrated = useMemoLoopStore((s) => s.hasHydrated);

  useEffect(() => {
    const store = useMemoLoopStore.getState();
    if (!store.hasHydrated) store.setHasHydrated(true);
    store.syncRecommendationDate();
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [tab]);

  /** Ganti tab; niat sesi yang belum terpakai dibuang bila meninggalkan Tinjau. */
  const switchTab = (next: TabKey) => {
    if (next !== "tinjau") setSessionIntent(null);
    setTab(next);
  };

  /** Terima rekomendasi / mulai tinjau dari Beranda: simpan daftar kartu
   *  lalu buka tab Tinjau — sesi dimulai otomatis di sana. */
  const startSession = (cardIds: string[], label: string) => {
    if (cardIds.length === 0) return;
    setSessionIntent({ cardIds, label });
    setTab("tinjau");
  };

  if (!mounted || !hasHydrated) {
    return <Splash />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar
        activeTab={tab}
        onTabChange={switchTab}
        onOpenPrivacy={() => setPrivacyOpen(true)}
      />

      <main className="flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
            >
              {tab === "beranda" && (
                <HomeScreen
                  onNavigate={switchTab}
                  onOpenPrivacy={() => setPrivacyOpen(true)}
                  onStartSession={startSession}
                />
              )}
              {tab === "unggah" && <UploadScreen onNavigate={switchTab} />}
              {tab === "tinjau" && (
                <ReviewScreen
                  onNavigate={switchTab}
                  intent={sessionIntent}
                  onConsumeIntent={() => setSessionIntent(null)}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <footer className="mt-auto border-t border-line bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-ink-soft sm:flex-row sm:px-6">
          <p className="font-medium text-ink">MemoLoop</p>
          <p>
            Pengulangan berjarak untuk materi kuliah · data belajarmu tersimpan
            lokal di browser ini.
          </p>
        </div>
      </footer>

      <PrivacyModal open={privacyOpen} onOpenChange={setPrivacyOpen} />
    </div>
  );
}
