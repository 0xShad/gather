"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  onRefresh: () => void;
}

export function RecentCheckIns({
  items,
  loading = false,
  refreshing = false,
  error = null,
  autoRefreshEnabled = false,
  onRefresh,
}: RecentCheckInsProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle className="text-base">Recent Check-Ins</CardTitle>
          <CardDescription className="mt-1 flex items-center gap-2">
            <span>Latest arrivals scanned at the door</span>
            {autoRefreshEnabled && (
              <Badge tone="indigo" className="text-[11px] font-normal">
                Auto-refresh 15s
              </Badge>
            )}
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={loading || refreshing}
          aria-label="Refresh recent check-ins"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span className="ml-1.5 hidden sm:inline">Refresh</span>
        </Button>
      </CardHeader>
      <CardContent>
        {loading && items.length === 0 ? (
          <div className="space-y-3" aria-busy="true">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3">
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-44" />
                </div>
                <Skeleton className="h-3 w-20" />
              </div>
            ))}
          </div>
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No check-ins yet"
            description="Scans will appear here as attendees arrive."
          />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {item.attendee.name || "Unnamed attendee"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.checkedInBy?.name ? `Scanned by ${item.checkedInBy.name}` : "Checked in"}
                  </p>
                </div>
                <div className="shrink-0 text-xs text-muted-foreground">
                  <TimezoneDate iso={item.checkedInAt} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
