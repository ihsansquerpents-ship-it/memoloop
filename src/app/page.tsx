"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Repeat } from "lucide-react";

import { Navbar } from "@/components/memoloop/navbar";
import { PrivacyModal } from "@/components/memoloop/privacy-modal";
import { HomeScreen } from "@/components/memoloop/screens/home-screen";
import { ReviewScreen } from "@/components/memoloop/screens/review-screen";
import { UploadScreen } from "@/components/memoloop/screens/upload-screen";
import { useToast } from "@/hooks/use-toast";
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

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas px-4 text-center">
      <span
        className="flex size-12 items-center justify-center rounded-xl bg-ink text-white"
        aria-hidden="true"
      >
        <Repeat className="size-6" />
      </span>
      <div className="space-y-1.5">
        <p className="text-lg font-bold text-ink">
          Data belajarmu gagal dimuat
        </p>
        <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
          Koneksi ke server MemoLoop terputus. Coba muat ulang — datamu tetap
          aman tersimpan di akunmu.
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="h-11 rounded-lg bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-ink/90"
      >
        Coba muat ulang
      </button>
    </div>
  );
}

export default function Page() {
  const [tab, setTab] = useState<TabKey>("beranda");
  const [privacyOpen, setPrivacyOpen] = useState(false);
  /** Sesi terfilter yang menunggu dibuka di tab Tinjau (dari Beranda). */
  const [sessionIntent, setSessionIntent] = useState<SessionIntent | null>(null);

  const status = useMemoLoopStore((s) => s.status);
  const userName = useMemoLoopStore((s) => s.profile.name);
  const lastSyncError = useMemoLoopStore((s) => s.lastSyncError);
  const { toast } = useToast();

  // Gerbang mounting: snapshot server "false", snapshot klien "true".
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  // Muat seluruh data akun dari server (Prisma, terisolasi per userId).
  // Tab awal bisa ditautkan lewat ?tab= (mis. /?tab=tinjau dari middleware
  // alias /tinjau) — dipakai setelah data siap, bukan sinkron di efek.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialTab = params.get("tab");
    const store = useMemoLoopStore.getState();
    void store.bootstrap().finally(() => {
      if (initialTab === "unggah" || initialTab === "tinjau") {
        setTab(initialTab);
      }
      store.syncRecommendationDate();
    });
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [tab]);

  // Toast galat sinkronisasi server (optimistic update yang gagal).
  useEffect(() => {
    if (!lastSyncError) return;
    toast({
      title: "Perubahan belum tersimpan",
      description: lastSyncError,
      variant: "destructive",
    });
    useMemoLoopStore.getState().clearSyncError();
  }, [lastSyncError, toast]);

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

  if (!mounted || status === "loading") {
    return <Splash />;
  }

  if (status === "error") {
    return (
      <LoadError onRetry={() => void useMemoLoopStore.getState().bootstrap()} />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar
        activeTab={tab}
        onTabChange={switchTab}
        onOpenPrivacy={() => setPrivacyOpen(true)}
        userName={userName}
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
            aman di akun saya dan terisolasi dari pengguna lain.
          </p>
        </div>
      </footer>

      <PrivacyModal open={privacyOpen} onOpenChange={setPrivacyOpen} />
    </div>
  );
}
