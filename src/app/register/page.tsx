"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { AlertTriangle, Loader2, UserPlus } from "lucide-react";

import { AuthShell } from "@/components/memoloop/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function RegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password;

    if (cleanName.length < 2) {
      setError("Nama minimal 2 karakter.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError("Format email tidak valid.");
      return;
    }
    if (cleanPassword.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          password: cleanPassword,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(
          data?.error ?? "Pendaftaran gagal. Periksa isianmu dan coba lagi."
        );
        return;
      }

      // Langsung masuk setelah akun dibuat — pengguna tidak perlu
      // mengetik ulang kredensialnya.
      const result = await signIn("credentials", {
        email: cleanEmail,
        password: cleanPassword,
        redirect: false,
      });
      if (result?.error) {
        // Akun berhasil dibuat tetapi sesi tidak terpasang — arahkan ke
        // login agar pengguna bisa masuk manual.
        router.replace("/login");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Koneksi ke server gagal. Coba lagi sebentar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Buat akun MemoLoop"
      description="Satu akun untuk semua materi kuliahmu — data belajar tersimpan aman dan terpisah dari mahasiswa lain."
      footer={
        <p>
          Sudah punya akun?{" "}
          <a
            href="/login"
            className="font-semibold text-ink underline underline-offset-4 transition-opacity hover:opacity-70"
          >
            Masuk di sini
          </a>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label htmlFor="register-name" className="text-ink">
            Nama
          </Label>
          <Input
            id="register-name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="mis. Bima Aditya"
            maxLength={60}
            className="h-11 border-line bg-card"
            aria-invalid={Boolean(error)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="register-email" className="text-ink">
            Email
          </Label>
          <Input
            id="register-email"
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
          <Label htmlFor="register-password" className="text-ink">
            Kata sandi
          </Label>
          <Input
            id="register-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Minimal 8 karakter"
            className="h-11 border-line bg-card"
            aria-invalid={Boolean(error)}
          />
          <p className="text-xs text-ink-soft">
            Gunakan minimal 8 karakter. Kata sandi disimpan ter-hash
            (bcrypt) — tidak pernah sebagai teks polos.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs font-medium leading-relaxed text-destructive"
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
            <UserPlus className="size-4" aria-hidden="true" />
          )}
          {loading ? "Membuat akun…" : "Daftar"}
        </Button>
      </form>
    </AuthShell>
  );
}
