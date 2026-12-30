"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { EventAnalyticsSummary } from "@/lib/attendance-client";

interface MetricsCardsProps {
  summary: EventAnalyticsSummary | null;
  loading?: boolean;
  error?: string | null;
}

export function MetricsCards({ summary, loading = false, error = null }: MetricsCardsProps) {
  if (loading && !summary) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Card key={idx}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
              <Skeleton className="mt-2 h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error && !summary) {
    return (
      <Card className="border-destructive/40 bg-destructive/5">
        <CardContent className="py-4 text-sm text-destructive">{error}</CardContent>
      </Card>
    );
  }

  if (!summary) return null;

  const capacityUsedPct =
    summary.capacity !== null && summary.capacity > 0
      ? Math.min(100, Math.round((summary.totalRegistrations / summary.capacity) * 100))
      : 0;

  const attendancePct = Math.round(summary.attendanceRate);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">Registrations</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight">{summary.totalRegistrations}</div>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.capacity !== null
              ? `of ${summary.capacity} total capacity`
              : "Unlimited capacity"}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">Checked-In</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight">{summary.checkedInCount}</div>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.totalRegistrations > 0
              ? `${Math.max(0, summary.totalRegistrations - summary.checkedInCount)} pending arrival`
              : "No registrations yet"}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Attendance Rate
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight">{attendancePct}%</div>
          <p className="mt-1 text-xs text-muted-foreground">Checked-in vs. registered</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Remaining Capacity
          </CardTitle>
        </CardHeader>
        <CardContent>
          {summary.remainingCapacity !== null ? (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold tracking-tight">
                  {summary.remainingCapacity}
                </span>
                <span className="text-xs text-muted-foreground">{capacityUsedPct}% full</span>
              </div>
              <div
                className="mt-2 h-2 w-full overflow-hidden rounded-full bg-secondary"
                role="progressbar"
                aria-valuenow={capacityUsedPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Event capacity used"
              >
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${capacityUsedPct}%` }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="text-2xl font-bold tracking-tight">Unlimited</div>
              <p className="mt-1 text-xs text-muted-foreground">No capacity limit set</p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
