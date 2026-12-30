"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Xmark } from "iconoir-react";

// March 1, 2027 23:59:59 in user's local timezone
const PROMO_END_MS = new Date(2027, 2, 1, 23, 59, 59).getTime();

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function getTimeLeft(targetMs: number): TimeLeft {
  const diff = Math.max(0, targetMs - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds };
}

const DISMISS_KEY = "gather-promo-dismissed";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function PromoBanner() {
  const [dismissed, setDismissed] = React.useState(false);

  React.useEffect(() => {
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === "1") setDismissed(true);
    } catch {
      // storage unavailable
    }
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // storage unavailable
    }
  };
  const [timeLeft, setTimeLeft] = React.useState<TimeLeft | null>(null);

  React.useEffect(() => {
    setTimeLeft(getTimeLeft(PROMO_END_MS));
    const timer = setInterval(() => {
      setTimeLeft(getTimeLeft(PROMO_END_MS));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  if (dismissed) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Limited time launch offer"
      className="relative z-50 border-b border-[#fdba74]/35 bg-gradient-to-r from-[#ea580c] via-[#f97316] to-[#c2410c] text-white"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1.5 px-10 py-2 text-center text-xs sm:text-[13px]">
        <span className="font-semibold tracking-[-0.01em] text-white">
          Launch Offer &middot; Free until Mar 1, 2027
        </span>

        <span aria-hidden="true" className="hidden text-white/50 sm:inline">
          &middot;
        </span>

        <span
          aria-live="off"
          className="inline-flex min-w-[15.5rem] items-center justify-center gap-1 font-mono text-[11px] font-semibold tracking-[0.02em] text-white tabular-nums sm:text-xs"
        >
          <span className="rounded bg-white/15 px-1.5 py-0.5">
            {timeLeft ? `${pad2(timeLeft.days)}d` : "--d"}
          </span>
          <span className="text-white/60">:</span>
          <span className="rounded bg-white/15 px-1.5 py-0.5">
            {timeLeft ? `${pad2(timeLeft.hours)}h` : "--h"}
          </span>
          <span className="text-white/60">:</span>
          <span className="rounded bg-white/15 px-1.5 py-0.5">
            {timeLeft ? `${pad2(timeLeft.minutes)}m` : "--m"}
          </span>
          <span className="text-white/60">:</span>
          <span className="rounded bg-white/15 px-1.5 py-0.5">
            {timeLeft ? `${pad2(timeLeft.seconds)}s` : "--s"}
          </span>
        </span>

        <Link
          href="/signup"
          className="inline-flex items-center gap-1 font-semibold text-white underline decoration-white/60 underline-offset-4 transition-opacity hover:opacity-85"
        >
          <span>Claim free</span>
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
        </Link>
      </div>

      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss announcement"
        className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-white/80 transition-colors hover:bg-white/15 hover:text-white sm:right-4"
      >
        <Xmark className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  );
}
