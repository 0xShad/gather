"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { TimezoneDate } from "@/components/events/timezone-date";
import type { EventAttendeeItem, RegistrationStatus } from "@/lib/attendance-client";

export type CheckInFilter = "ALL" | "CHECKED_IN" | "NOT_CHECKED_IN";

interface AttendeeTableProps {
  items: EventAttendeeItem[];
  loading?: boolean;
  loadingMore?: boolean;
  error?: string | null;
  hasMore: boolean;
  search: string;
  statusFilter: RegistrationStatus | "";
  checkInFilter: CheckInFilter;
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: RegistrationStatus | "") => void;
  onCheckInFilterChange: (value: CheckInFilter) => void;
  onLoadMore: () => void;
}

function statusBadgeTone(status: RegistrationStatus) {
  switch (status) {
    case "REGISTERED":
      return "emerald" as const;
    case "CANCELLED":
      return "red" as const;
    case "WAITLISTED":
      return "amber" as const;
  }
}

export function AttendeeTable({
  items,
  loading = false,
  loadingMore = false,
  error = null,
  hasMore,
  search,
  statusFilter,
  checkInFilter,
  onSearchChange,
  onStatusFilterChange,
  onCheckInFilterChange,
  onLoadMore,
}: AttendeeTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Attendees</CardTitle>
        <CardDescription>
          Search and filter registered attendees and their check-in status.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="attendee-search">Search</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="attendee-search"
                type="search"
                placeholder="Name or email..."
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="attendee-status-filter">Registration Status</Label>
            <select
              id="attendee-status-filter"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value as RegistrationStatus | "")}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="">All statuses</option>
              <option value="REGISTERED">Registered</option>
              <option value="WAITLISTED">Waitlisted</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="attendee-checkin-filter">Check-In Status</Label>
            <select
              id="attendee-checkin-filter"
              value={checkInFilter}
              onChange={(e) => onCheckInFilterChange(e.target.value as CheckInFilter)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">All attendees</option>
              <option value="CHECKED_IN">Checked in</option>
              <option value="NOT_CHECKED_IN">Not checked in</option>
            </select>
          </div>
        </div>

        {loading && items.length === 0 ? (
          <div className="space-y-2.5" aria-busy="true">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton key={idx} className="h-12 w-full" />
            ))}
          </div>
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No attendees found"
            description="Try adjusting your search or filter criteria."
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">Attendee</th>
                    <th className="px-4 py-2.5 font-medium">Registration</th>
                    <th className="px-4 py-2.5 font-medium">Check-In</th>
                    <th className="pl-4 py-2.5 font-medium">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((attendee) => (
                    <tr key={attendee.registrationId} className="hover:bg-muted/40">
                      <td className="py-3 pr-4">
                        <div className="font-medium">
                          {attendee.attendee.name || "Unnamed attendee"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {attendee.attendee.email}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={statusBadgeTone(attendee.status)}>{attendee.status}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        {attendee.checkIn ? (
                          <div className="space-y-0.5">
                            <Badge tone="emerald">Checked In</Badge>
                            <div className="text-xs text-muted-foreground">
                              <TimezoneDate iso={attendee.checkIn.checkedInAt} />
                            </div>
                          </div>
                        ) : (
                          <Badge tone="slate">Pending</Badge>
                        )}
                      </td>
                      <td className="pl-4 py-3 text-xs text-muted-foreground">
                        <TimezoneDate iso={attendee.registeredAt} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {items.map((attendee) => (
                <div
                  key={attendee.registrationId}
                  className="rounded-lg border border-border p-3 text-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {attendee.attendee.name || "Unnamed attendee"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {attendee.attendee.email}
                      </p>
                    </div>
                    <Badge tone={statusBadgeTone(attendee.status)}>{attendee.status}</Badge>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {attendee.checkIn ? (
                        <Badge tone="emerald">Checked In</Badge>
                      ) : (
                        <Badge tone="slate">Pending</Badge>
                      )}
                    </span>
                    <TimezoneDate iso={attendee.registeredAt} showTime={false} />
                  </div>
                </div>
              ))}
            </div>

            {hasMore && (
              <div className="flex justify-center pt-2">
                <Button type="button" variant="outline" onClick={onLoadMore} disabled={loadingMore}>
                  {loadingMore ? "Loading..." : "Load more"}
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
