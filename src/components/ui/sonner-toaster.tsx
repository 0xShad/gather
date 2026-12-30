"use client";

import { Toaster } from "sonner";
import { useTheme } from "@/components/theme/theme-provider";

export function SonnerToaster() {
  const { theme } = useTheme();

  return (
    <Toaster
      theme={theme}
      position="bottom-right"
      richColors={false}
      toastOptions={{
        classNames: {
          toast:
            "bg-[var(--surface-elevated)] text-[var(--ink-primary)] border border-[var(--border-hairline)] rounded-[16px] shadow-[var(--shadow-modal)] font-sans",
          title: "text-sm font-semibold text-[var(--ink-primary)]",
          description: "text-xs text-[var(--ink-muted)]",
          actionButton:
            "bg-[var(--accent-primary)] text-[var(--ink-inverse)] rounded-lg text-xs font-semibold",
          cancelButton:
            "bg-[var(--surface-subtle)] text-[var(--ink-secondary)] rounded-lg text-xs font-semibold",
          closeButton:
            "bg-[var(--surface-subtle)] text-[var(--ink-muted)] border border-[var(--border-hairline)]",
        },
      }}
    />
  );
}
