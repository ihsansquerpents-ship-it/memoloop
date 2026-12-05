"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { AlertTriangle, Loader2, LogIn } from "lucide-react";

import { AuthShell } from "@/components/memoloop/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <AuthShell title="Masuk ke MemoLoop" description="Memuat…">
          <p className="flex items-center justify-center gap-2 py-6 text-sm text-ink-soft">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Menyiapkan halaman…
          </p>
        </AuthShell>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  /** Tujuan setelah masuk — default ke aplikasi utama. */
  const callbackUrlRaw = searchParams.get("callbackUrl") ?? "/";
  const callbackUrl = callbackUrlRaw.startsWith("/") ? callbackUrlRaw : "/";

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError("Isi email dan kata sandi kamu dulu.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const result = await signIn("credentials", {
        email: cleanEmail,
        password,
        redirect: false,
      });
      if (result?.error) {
        setError(
          "Email atau kata sandi salah. Periksa kembali, atau daftar akun baru."
        );
        return;
      }
      router.replace(callbackUrl);
      router.refresh();
    } catch {
      setError("Koneksi ke server gagal. Coba lagi sebentar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Masuk ke MemoLoop"
      description="Lanjutkan belajar dengan pengulangan berjarak — semua kartu dan jadwal tinjauanmu sudah menunggu."
      footer={
        <p>
          Belum punya akun?{" "}
          <a
            href="/register"
            className="font-semibold text-ink underline underline-offset-4 transition-opacity hover:opacity-70"
          >
            Daftar sekarang
          </a>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="login-email" className="text-ink">
            Email
          </Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nama@student.ac.id"
            className="h-11 border-line bg-card"
            aria-invalid={Boolean(error)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="login-password" className="text-ink">
            Kata sandi
          </Label>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Kata sandi akunmu"
            className="h-11 border-line bg-card"
            aria-invalid={Boolean(error)}
          />
        </div>

        {error && (
          <p
            role="alert"
            className={cn(
              "flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5",
              "text-xs font-medium leading-relaxed text-destructive"
            )}
          >
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        <Button
          type="submit"
          disabled={loading}
          className="h-11 w-full rounded-lg px-5"
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogIn className="size-4" aria-hidden="true" />
          )}
          {loading ? "Memeriksa akun…" : "Masuk"}
        </Button>
      </form>
    </AuthShell>
  );
}
