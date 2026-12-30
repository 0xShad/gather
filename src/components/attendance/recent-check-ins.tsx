"use client";

import * as React from "react";
import { Refresh } from "iconoir-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { TimezoneDate } from "@/components/events/timezone-date";
import type { RecentCheckInItem } from "@/lib/attendance-client";

interface RecentCheckInsProps {
  items: RecentCheckInItem[];
  loading?: boolean;
  refreshing?: boolean;
  error?: string | null;
  autoRefreshEnabled?: boolean;
  liveConnected?: boolean;
  onRefresh: () => void;
}

export function RecentCheckIns({
  items,
  loading = false,
  refreshing = false,
  error = null,
  autoRefreshEnabled = false,
  liveConnected = false,
  onRefresh,
}: RecentCheckInsProps) {
  return (
    <section className="space-y-4 rounded-[22px] bg-[var(--surface-subtle)] p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
            Recent Check-Ins
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
            <span>Latest arrivals scanned at the door</span>
            {liveConnected ? (
              <Badge tone="positive" dot>
                Live
              </Badge>
            ) : autoRefreshEnabled ? (
              <Badge tone="info" dot>
                Auto 15s
              </Badge>
            ) : null}
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={loading || refreshing}
          aria-label="Refresh recent check-ins"
        >
          <Refresh
            className={`h-3.5 w-3.5 shrink-0 ${refreshing ? "animate-spin" : ""}`}
            strokeWidth={2}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </div>

      {loading && items.length === 0 ? (
        <div className="space-y-2.5" aria-busy="true">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-12 w-full bg-[var(--surface-elevated)]" />
          ))}
        </div>
      ) : error ? (
        <p className="text-xs font-medium text-[var(--status-danger)]">{error}</p>
      ) : items.length === 0 ? (
        <EmptyState
          dashed
          title="No check-ins yet"
          description="Scans will appear here as attendees arrive."
        />
      ) : (
        <ul className="divide-y divide-[var(--border-hairline)] rounded-[18px] bg-[var(--surface-elevated)] px-4">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                  {item.attendee.name || "Unnamed attendee"}
                </p>
                <p className="truncate text-[11px] text-[var(--ink-muted)]">
                  {item.checkedInBy?.name ? `Scanned by ${item.checkedInBy.name}` : "Checked in"}
                </p>
              </div>
              <div className="shrink-0 text-[11px] text-[var(--ink-muted)]">
                <TimezoneDate iso={item.checkedInAt} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
