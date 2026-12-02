import { Repeat } from "lucide-react";

/**
 * Kerangka halaman autentikasi (login/daftar) bertema MemoLoop:
 * latar warm off-white, kartu putih, border tipis, aksi hitam arang.
 * Footer menempel ke bawah viewport lewat flex + mt-auto.
 */
export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:py-14">
        <div className="w-full max-w-md">
          <div className="mb-7 flex flex-col items-center gap-2.5 text-center">
            <span
              className="flex size-11 items-center justify-center rounded-xl bg-ink text-white"
              aria-hidden="true"
            >
              <Repeat className="size-5" />
            </span>
            <div>
              <p className="text-xl font-extrabold tracking-tight text-ink">
                MemoLoop
              </p>
              <p className="mt-0.5 text-xs text-ink-soft">
                Pengulangan berjarak untuk materi kuliah
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
            <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {title}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
              {description}
            </p>
            <div className="mt-6">{children}</div>
          </div>

          {footer && (
            <div className="mt-5 text-center text-sm text-ink-soft">
              {footer}
            </div>
          )}
        </div>
      </main>

      <footer className="mt-auto border-t border-line bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-1.5 px-4 py-4 text-xs text-ink-soft sm:flex-row sm:px-6">
          <p className="font-medium text-ink">MemoLoop</p>
          <p>Data belajar tersimpan aman di akun kamu dan terisolasi antar pengguna.</p>
        </div>
      </footer>
    </div>
  );
}
