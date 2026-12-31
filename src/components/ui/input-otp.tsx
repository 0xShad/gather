"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputOTPProps {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  length?: number;
  isInvalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  id?: string;
  className?: string;
  "aria-describedby"?: string;
}

/**
 * BoardUI-inspired segmented 6-digit OTP input styled with Shadrack Design System tokens.
 */
export function InputOTP({
  value,
  onChange,
  onComplete,
  length = 6,
  isInvalid = false,
  disabled = false,
  autoFocus = false,
  id,
  className,
  "aria-describedby": ariaDescribedBy,
}: InputOTPProps) {
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const normalized = value.replace(/\D/g, "").slice(0, length);
  const digits = Array.from({ length }, (_, idx) => normalized[idx] ?? "");

  const focusSlot = React.useCallback(
    (index: number) => {
      const bounded = Math.max(0, Math.min(length - 1, index));
      const target = inputRefs.current[bounded];
      if (target) {
        target.focus();
        target.select();
      }
    },
    [length]
  );

  const commitDigits = React.useCallback(
    (nextDigits: string[], nextFocusIndex?: number) => {
      const nextValue = nextDigits.join("").replace(/\D/g, "").slice(0, length);
      onChange(nextValue);
      if (typeof nextFocusIndex === "number") {
        focusSlot(nextFocusIndex);
      }
      if (nextValue.length === length) {
        onComplete?.(nextValue);
      }
    },
    [focusSlot, length, onChange, onComplete]
  );

  function handleChange(idx: number, raw: string) {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      const nextDigits = [...digits];
      nextDigits[idx] = "";
      commitDigits(nextDigits);
      return;
    }

    if (clean.length > 1) {
      const startIdx = clean.length >= length ? 0 : idx;
      const nextDigits = [...digits];
      for (let i = 0; i < clean.length && startIdx + i < length; i += 1) {
        nextDigits[startIdx + i] = clean[i] ?? "";
      }
      const focusIdx = Math.min(length - 1, startIdx + clean.length);
      commitDigits(nextDigits, focusIdx);
      return;
    }

    const nextDigits = [...digits];
    nextDigits[idx] = clean;
    const focusIdx = idx < length - 1 ? idx + 1 : undefined;
    commitDigits(nextDigits, focusIdx);
  }

  function handleKeyDown(idx: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      if (digits[idx]) {
        event.preventDefault();
        const nextDigits = [...digits];
        nextDigits[idx] = "";
        commitDigits(nextDigits);
      } else if (idx > 0) {
        event.preventDefault();
        const nextDigits = [...digits];
        nextDigits[idx - 1] = "";
        commitDigits(nextDigits, idx - 1);
      }
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (idx > 0) focusSlot(idx - 1);
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      if (idx < length - 1) focusSlot(idx + 1);
    }
  }

  function handlePaste(idx: number, event: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    event.preventDefault();

    const startIdx = pasted.length > 1 ? 0 : idx;
    const nextDigits = pasted.length > 1 ? Array.from({ length }, () => "") : [...digits];
    for (let i = 0; i < pasted.length && startIdx + i < length; i += 1) {
      nextDigits[startIdx + i] = pasted[i] ?? "";
    }
    const focusIdx = Math.min(length - 1, startIdx + pasted.length - 1);
    commitDigits(nextDigits, focusIdx);
  }

  return (
    <div
      id={id}
      role="group"
      aria-label="6-digit verification code"
      aria-describedby={ariaDescribedBy}
      className={cn("flex items-center justify-between gap-2", className)}
    >
      {digits.map((digit, idx) => (
        <React.Fragment key={idx}>
          {idx === 3 && length === 6 ? (
            <span
              aria-hidden="true"
              className="h-0.5 w-2 shrink-0 rounded-full bg-[var(--border-strong)]"
            />
          ) : null}
          <input
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={idx === 0 ? "one-time-code" : "off"}
            autoFocus={autoFocus && idx === 0}
            maxLength={length}
            value={digit}
            disabled={disabled}
            aria-label={`Digit ${idx + 1} of ${length}`}
            aria-invalid={isInvalid || undefined}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={(e) => handlePaste(idx, e)}
            className={cn(
              "h-12 w-full min-w-0 rounded-xl border bg-[var(--surface-subtle)] text-center font-mono text-lg font-semibold tabular-nums text-[var(--ink-primary)] transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 sm:h-13",
              isInvalid
                ? "border-[var(--status-danger)] focus:border-[var(--status-danger)] focus:ring-[var(--status-danger)]/15"
                : "border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]/15"
            )}
          />
        </React.Fragment>
      ))}
    </div>
  );
}
