"use client";

import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";

interface BoardChartCardProps {
  eyebrow: string;
  headline: React.ReactNode;
  delta?: React.ReactNode;
  headerRight?: React.ReactNode;
  loading?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function BoardChartCard({
  eyebrow,
  headline,
  delta,
  headerRight,
  loading = false,
  className = "",
  children,
}: BoardChartCardProps) {
  if (loading) {
    return (
      <section
        aria-busy="true"
        className={`flex flex-col justify-between gap-4 rounded-[22px] bg-[var(--surface-subtle)] p-5 ${className}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-3 w-24 bg-[var(--surface-elevated)]" />
            <Skeleton className="h-7 w-28 bg-[var(--surface-elevated)]" />
            <Skeleton className="h-3 w-36 bg-[var(--surface-elevated)]" />
          </div>
          <Skeleton className="h-7 w-20 rounded-[10px] bg-[var(--surface-elevated)]" />
        </div>
        <Skeleton className="h-[210px] w-full rounded-[16px] bg-[var(--surface-elevated)]" />
      </section>
    );
  }

  return (
    <section
      className={`flex flex-col justify-between gap-4 rounded-[22px] bg-[var(--surface-subtle)] p-5 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <span className="block text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
            {eyebrow}
          </span>
          <div className="font-mono text-[23px] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--ink-primary)] tabular-nums">
            {headline}
          </div>
          {delta ? <p className="text-[12px] text-[var(--ink-muted)]">{delta}</p> : null}
        </div>
        {headerRight ? <div className="shrink-0">{headerRight}</div> : null}
      </div>

      <div className="w-full">{children}</div>
    </section>
  );
}
