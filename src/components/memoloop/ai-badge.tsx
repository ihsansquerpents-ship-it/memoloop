import { RefreshCw, ScanText, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

const MODULES = {
  1: {
    label: "AI 1 · Convert images to text",
    className: "bg-ai1",
    Icon: ScanText,
  },
  2: {
    label: "AI 2 · Refine processes",
    className: "bg-ai2",
    Icon: RefreshCw,
  },
  3: {
    label: "AI 3 · Personalized recommendations",
    className: "bg-ai3",
    Icon: Sparkles,
  },
} as const;

export function AIBadge({
  module,
  label,
  className,
}: {
  module: 1 | 2 | 3;
  /** Teks kustom bila konteks memanggil varian, mis. "AI 1 · hasil OCR". */
  label?: string;
  className?: string;
}) {
  const config = MODULES[module];
  const Icon = config.Icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide text-white",
        config.className,
        className
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {label ?? config.label}
    </span>
  );
}
