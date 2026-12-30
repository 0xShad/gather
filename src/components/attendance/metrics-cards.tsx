"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { PROGRESS_SPRING, REDUCED_INSTANT } from "@/lib/motion";
import type { EventAnalyticsSummary } from "@/lib/attendance-client";

interface MetricsCardsProps {
  summary: EventAnalyticsSummary | null;
  loading?: boolean;
  error?: string | null;
}

export function MetricsCards({ summary, loading = false, error = null }: MetricsCardsProps) {
  const prefersReducedMotion = useReducedMotion();

  if (loading && !summary) {
    return (
      <div
        className="grid grid-cols-2 gap-4 rounded-[22px] bg-[var(--surface-subtle)] p-5 lg:grid-cols-4"
        aria-busy="true"
      >
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="space-y-2">
            <Skeleton className="h-3 w-20 bg-[var(--surface-elevated)]" />
            <Skeleton className="h-7 w-16 bg-[var(--surface-elevated)]" />
            <Skeleton className="h-3 w-28 bg-[var(--surface-elevated)]" />
          </div>
        ))}
      </div>
    );
  }

  if (error && !summary) {
    return <Alert kind="error">{error}</Alert>;
  }

  if (!summary) return null;

  const capacityUsedPct =
    summary.capacity !== null && summary.capacity > 0
      ? Math.min(100, Math.round((summary.totalRegistrations / summary.capacity) * 100))
      : 0;

  const attendancePct = Math.round(summary.attendanceRate);

  return (
    <div className="grid grid-cols-2 gap-y-4 rounded-[22px] bg-[var(--surface-subtle)] py-4 lg:grid-cols-4 lg:gap-y-0">
      <div className="flex flex-col gap-1 pr-4 pl-5 lg:border-r lg:border-[var(--border-hairline)]">
        <span className="text-[9px] font-semibold tracking-[1.08px] text-[var(--ink-muted)] uppercase">
          Registrations
        </span>
        <span className="font-mono text-[23px] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--ink-primary)] tabular-nums">
          {summary.totalRegistrations}
        </span>
        <span className="text-[11px] text-[var(--ink-muted)]">
          {summary.capacity !== null
            ? `of ${summary.capacity} total capacity`
            : "Unlimited capacity"}
        </span>
      </div>

      <div className="flex flex-col gap-1 pr-4 pl-5 lg:border-r lg:border-[var(--border-hairline)]">
        <span className="text-[9px] font-semibold tracking-[1.08px] text-[var(--ink-muted)] uppercase">
          Checked-In
        </span>
        <span className="font-mono text-[23px] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--ink-primary)] tabular-nums">
          {summary.checkedInCount}
        </span>
        <span className="text-[11px] text-[var(--ink-muted)]">
          {summary.totalRegistrations > 0
            ? `${Math.max(0, summary.totalRegistrations - summary.checkedInCount)} pending arrival`
            : "No registrations yet"}
        </span>
      </div>

      <div className="flex flex-col gap-1 pr-4 pl-5 lg:border-r lg:border-[var(--border-hairline)]">
        <span className="text-[9px] font-semibold tracking-[1.08px] text-[var(--ink-muted)] uppercase">
          Attendance Rate
        </span>
        <span className="font-mono text-[23px] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--ink-primary)] tabular-nums">
          {attendancePct}%
        </span>
        <span className="text-[11px] text-[var(--ink-muted)]">Checked-in vs. registered</span>
      </div>

      <div className="flex flex-col gap-1 pr-4 pl-5">
        <span className="text-[9px] font-semibold tracking-[1.08px] text-[var(--ink-muted)] uppercase">
          Remaining Capacity
        </span>
        {summary.remainingCapacity !== null ? (
          <>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-[23px] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--ink-primary)] tabular-nums">
                {summary.remainingCapacity}
              </span>
              <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                {capacityUsedPct}% full
              </span>
            </div>
            <div
              className="mt-1 h-[5px] w-full overflow-hidden rounded-[4px] bg-[var(--surface-muted)]"
              role="progressbar"
              aria-valuenow={capacityUsedPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Event capacity used"
            >
              <motion.div
                initial={prefersReducedMotion ? false : { width: 0 }}
                animate={{ width: `${capacityUsedPct}%` }}
                transition={prefersReducedMotion ? REDUCED_INSTANT : PROGRESS_SPRING}
                className="h-full rounded-[4px] bg-[var(--accent-primary)]"
              />
            </div>
          </>
        ) : (
          <>
            <span className="text-[23px] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
              Unlimited
            </span>
            <span className="text-[11px] text-[var(--ink-muted)]">No capacity limit set</span>
          </>
        )}
      </div>
    </div>
  );
}
