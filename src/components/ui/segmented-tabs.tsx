"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { REDUCED_INSTANT, TAB_SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface SegmentedTabItem<T extends string = string> {
  value: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  layoutId = "segmented-tab-pill",
  className,
}: {
  items: readonly SegmentedTabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  layoutId?: string;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex flex-wrap items-center gap-1 rounded-full bg-[var(--surface-subtle)] p-1.5",
        className
      )}
    >
      {items.map((item) => {
        const isActive = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.value)}
            className={cn(
              "relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors",
              isActive
                ? "text-[var(--ink-primary)]"
                : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            )}
          >
            {isActive ? (
              <motion.span
                layoutId={layoutId}
                transition={prefersReducedMotion ? REDUCED_INSTANT : TAB_SPRING}
                className="absolute inset-0 rounded-full bg-[var(--surface-elevated)] shadow-xs"
              />
            ) : null}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {item.icon}
              <span>{item.label}</span>
              {item.count !== undefined ? (
                <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                  {item.count}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
