"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Refresh, WarningTriangle } from "iconoir-react";
import { useSound } from "@/components/sound/sound-provider";
import { REDUCED_FADE, STATE_SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { buttonClasses, type ButtonProps } from "./button";

export type ActionState = "idle" | "loading" | "success" | "error";

export function useActionFeedback(initialState: ActionState = "idle") {
  const [state, setState] = React.useState<ActionState>(initialState);
  const timerRef = React.useRef<number | null>(null);

  const clearTimer = React.useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  React.useEffect(() => clearTimer, [clearTimer]);

  const setFeedback = React.useCallback(
    (next: ActionState) => {
      clearTimer();
      setState(next);
      if (next === "success") {
        timerRef.current = window.setTimeout(() => setState("idle"), 1800);
      } else if (next === "error") {
        timerRef.current = window.setTimeout(() => setState("idle"), 2000);
      }
    },
    [clearTimer]
  );

  return [state, setFeedback] as const;
}

export interface ActionButtonProps extends Omit<ButtonProps, "loading"> {
  state?: ActionState;
  loadingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
  playLoadingCue?: boolean;
}

export function ActionButton({
  state = "idle",
  loadingLabel = "Working...",
  successLabel = "Done",
  errorLabel = "Failed",
  playLoadingCue = false,
  variant = "primary",
  size = "md",
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ActionButtonProps) {
  const prefersReducedMotion = useReducedMotion();
  const { playCue } = useSound();
  const prevStateRef = React.useRef<ActionState>(state);

  React.useEffect(() => {
    if (prevStateRef.current === state) return;
    prevStateRef.current = state;
    if (state === "success") playCue("success");
    else if (state === "error") playCue("error");
    else if (state === "loading" && playLoadingCue) playCue("loading");
  }, [state, playLoadingCue, playCue]);

  const isBusy = state === "loading";

  return (
    <motion.button
      type={type}
      disabled={disabled || isBusy}
      aria-busy={isBusy || undefined}
      animate={state === "error" && !prefersReducedMotion ? { x: [0, -4, 4, -3, 2, 0] } : { x: 0 }}
      transition={{ duration: 0.36, ease: "easeOut" }}
      className={cn(
        buttonClasses(state === "error" ? "danger" : variant, size, className),
        "inline-grid place-items-center"
      )}
      {...(props as React.ComponentProps<typeof motion.button>)}
    >
      {/* Invisible sizer spans to guarantee zero layout shift */}
      <span className="invisible col-start-1 row-start-1 inline-flex items-center gap-2">
        {children}
      </span>
      <span className="invisible col-start-1 row-start-1 inline-flex items-center gap-2">
        <Refresh className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
        {loadingLabel}
      </span>
      <span className="invisible col-start-1 row-start-1 inline-flex items-center gap-2">
        <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
        {successLabel}
      </span>

      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={state}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.94 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.94 }}
          transition={prefersReducedMotion ? REDUCED_FADE : STATE_SPRING}
          className="col-start-1 row-start-1 inline-flex items-center justify-center gap-2"
        >
          {state === "loading" ? (
            <>
              <Refresh
                className="h-4 w-4 shrink-0 animate-spin"
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <span>{loadingLabel}</span>
            </>
          ) : state === "success" ? (
            <>
              <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
              <span>{successLabel}</span>
            </>
          ) : state === "error" ? (
            <>
              <WarningTriangle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{errorLabel}</span>
            </>
          ) : (
            children
          )}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}
