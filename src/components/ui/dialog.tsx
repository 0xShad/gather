"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Xmark } from "iconoir-react";
import { MODAL_SPRING, REDUCED_FADE } from "@/lib/motion";

export function Dialog({
  open,
  onClose,
  title,
  description,
  icon,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  const titleId = React.useId();
  const prefersReducedMotion = useReducedMotion();

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[var(--surface-scrim)] backdrop-blur-xs"
            aria-hidden="true"
          />
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={prefersReducedMotion ? REDUCED_FADE : MODAL_SPRING}
            className="relative z-10 w-full max-w-md rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow-modal)]"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                {icon ? (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--ink-primary)]">
                    {icon}
                  </div>
                ) : null}
                <div>
                  <h2
                    id={titleId}
                    className="text-base font-semibold tracking-[-0.02em] text-[var(--ink-primary)]"
                  >
                    {title}
                  </h2>
                  {description ? (
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                      {description}
                    </p>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                data-cuelume-close=""
                aria-label="Close dialog"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
              >
                <Xmark className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
