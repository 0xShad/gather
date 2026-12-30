"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CheckCircle, InfoCircle, WarningTriangle } from "iconoir-react";
import { NAV_SPRING, REDUCED_FADE } from "@/lib/motion";

export interface ToastMessage {
  id: string;
  message: string;
  kind?: "info" | "success" | "error";
}

export function FloatingToast({
  toast,
  onDismiss,
}: {
  toast: ToastMessage | null;
  onDismiss: () => void;
}) {
  const prefersReducedMotion = useReducedMotion();

  React.useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 3200);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  return (
    <AnimatePresence>
      {toast ? (
        <motion.div
          key={toast.id}
          role="status"
          aria-live="polite"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
          transition={prefersReducedMotion ? REDUCED_FADE : NAV_SPRING}
          className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-full bg-[var(--ink-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-inverse)] shadow-lg"
        >
          {toast.kind === "success" ? (
            <CheckCircle
              className="h-4 w-4 shrink-0 text-[var(--status-positive)]"
              strokeWidth={2.2}
              aria-hidden="true"
            />
          ) : toast.kind === "error" ? (
            <WarningTriangle
              className="h-4 w-4 shrink-0 text-[var(--status-danger)]"
              strokeWidth={2.2}
              aria-hidden="true"
            />
          ) : (
            <InfoCircle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
