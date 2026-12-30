"use client";

import * as React from "react";
import { WarningTriangle } from "iconoir-react";
import { toast } from "sonner";
import { Badge, type SemanticStatus } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { inputBaseClasses, SearchPillInput } from "@/components/ui/input";
import { INPUT_LIMITS, validateSearchQuery } from "@/lib/validation";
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
  onRevokeTicket?: (ticketId: string) => Promise<void>;
}

function statusBadgeTone(status: RegistrationStatus): SemanticStatus {
  switch (status) {
    case "REGISTERED":
      return "positive";
    case "CANCELED":
      return "danger";
    case "WAITLISTED":
      return "warning";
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
  onRevokeTicket,
}: AttendeeTableProps) {
  const [revokeTarget, setRevokeTarget] = React.useState<EventAttendeeItem | null>(null);
  const [revoking, setRevoking] = React.useState(false);
  const [revokeError, setRevokeError] = React.useState<string | null>(null);

  async function handleConfirmRevoke() {
    if (!revokeTarget?.ticket || !onRevokeTicket) return;
    setRevoking(true);
    setRevokeError(null);
    try {
      await onRevokeTicket(revokeTarget.ticket.id);
      toast.success("Ticket revoked.");
      setRevokeTarget(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to revoke ticket.";
      setRevokeError(message);
      toast.error(message);
    } finally {
      setRevoking(false);
    }
  }
  return (
    <section className="space-y-4 rounded-[22px] bg-[var(--surface-subtle)] p-5">
      <div>
        <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
          Attendees
        </h2>
        <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
          Search and filter registered attendees and their check-in status.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <Label htmlFor="attendee-search">Search</Label>
          <SearchPillInput
            id="attendee-search"
            placeholder="Name or email..."
            value={search}
            maxLength={INPUT_LIMITS.search.queryMax}
            onChange={(val) => {
              if (validateSearchQuery(val) === null) {
                onSearchChange(val);
              }
            }}
            className="[&_input]:bg-[var(--surface-elevated)]"
          />
        </div>

        <div>
          <Label htmlFor="attendee-status-filter">Registration Status</Label>
          <select
            id="attendee-status-filter"
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value as RegistrationStatus | "")}
            className={`${inputBaseClasses} bg-[var(--surface-elevated)]`}
          >
            <option value="">All statuses</option>
            <option value="REGISTERED">Registered</option>
            <option value="WAITLISTED">Waitlisted</option>
            <option value="CANCELED">Cancelled</option>
          </select>
        </div>

        <div>
          <Label htmlFor="attendee-checkin-filter">Check-In Status</Label>
          <select
            id="attendee-checkin-filter"
            value={checkInFilter}
            onChange={(e) => onCheckInFilterChange(e.target.value as CheckInFilter)}
            className={`${inputBaseClasses} bg-[var(--surface-elevated)]`}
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
            <Skeleton key={idx} className="h-12 w-full bg-[var(--surface-elevated)]" />
          ))}
        </div>
      ) : error ? (
        <p className="text-xs font-medium text-[var(--status-danger)]">{error}</p>
      ) : items.length === 0 ? (
        <EmptyState
          dashed
          title="No attendees found"
          description="Try adjusting your search or filter criteria."
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-[18px] bg-[var(--surface-elevated)] md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-hairline)] text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                <tr>
                  <th className="px-4 py-3">Attendee</th>
                  <th className="px-4 py-3">Registration</th>
                  <th className="px-4 py-3">Check-In</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {items.map((attendee) => (
                  <tr
                    key={attendee.registrationId}
                    className="transition-colors hover:bg-[var(--surface-subtle)]/50"
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[var(--ink-primary)]">
                        {attendee.attendee.name || "Unnamed attendee"}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {attendee.attendee.email}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusBadgeTone(attendee.status)} dot>
                        {attendee.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {attendee.checkIn ? (
                        <div className="space-y-0.5">
                          <Badge tone="positive" dot>
                            Checked In
                          </Badge>
                          <div className="text-[11px] text-[var(--ink-muted)]">
                            <TimezoneDate iso={attendee.checkIn.checkedInAt} />
                          </div>
                        </div>
                      ) : (
                        <Badge tone="neutral">Pending</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ink-muted)]">
                      <TimezoneDate iso={attendee.registeredAt} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {attendee.ticket?.status === "ACTIVE" && onRevokeTicket ? (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setRevokeError(null);
                            setRevokeTarget(attendee);
                          }}
                          className="h-7 px-2.5 text-[11px]"
                        >
                          Revoke
                        </Button>
                      ) : attendee.ticket?.status === "REVOKED" ? (
                        <Badge tone="danger">Revoked</Badge>
                      ) : (
                        <span className="text-xs text-[var(--ink-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-2.5 md:hidden">
            {items.map((attendee) => (
              <div
                key={attendee.registrationId}
                className="rounded-[18px] bg-[var(--surface-elevated)] p-3.5 text-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[var(--ink-primary)]">
                      {attendee.attendee.name || "Unnamed attendee"}
                    </p>
                    <p className="truncate text-xs text-[var(--ink-muted)]">
                      {attendee.attendee.email}
                    </p>
                  </div>
                  <Badge tone={statusBadgeTone(attendee.status)} dot>
                    {attendee.status}
                  </Badge>
                </div>
                <div className="mt-2.5 flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span>
                    {attendee.checkIn ? (
                      <Badge tone="positive" dot>
                        Checked In
                      </Badge>
                    ) : (
                      <Badge tone="neutral">Pending</Badge>
                    )}
                  </span>
                  <TimezoneDate iso={attendee.registeredAt} showTime={false} />
                </div>
                {attendee.ticket?.status === "ACTIVE" && onRevokeTicket ? (
                  <div className="mt-2.5 flex justify-end border-t border-[var(--border-hairline)] pt-2">
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setRevokeError(null);
                        setRevokeTarget(attendee);
                      }}
                      className="h-7 px-2.5 text-[11px]"
                    >
                      Revoke
                    </Button>
                  </div>
                ) : attendee.ticket?.status === "REVOKED" ? (
                  <div className="mt-2.5 flex justify-end border-t border-[var(--border-hairline)] pt-2">
                    <Badge tone="danger">Revoked</Badge>
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          {hasMore ? (
            <div className="flex justify-center pt-1">
              <Button type="button" variant="outline" onClick={onLoadMore} disabled={loadingMore}>
                {loadingMore ? "Loading..." : "Load more"}
              </Button>
            </div>
          ) : null}
        </>
      )}

      <Dialog
        open={revokeTarget !== null}
        onClose={() => {
          if (!revoking) {
            setRevokeTarget(null);
            setRevokeError(null);
          }
        }}
        title="Revoke this ticket?"
        description="Revoke this ticket? The attendee's QR code will immediately stop working at check-in."
        icon={
          <WarningTriangle
            className="h-5 w-5 text-[var(--status-danger)]"
            strokeWidth={1.8}
            aria-hidden="true"
          />
        }
      >
        {revokeError ? (
          <p className="mb-3 text-xs font-medium text-[var(--status-danger)]">{revokeError}</p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={revoking}
            onClick={() => {
              setRevokeTarget(null);
              setRevokeError(null);
            }}
          >
            Keep Ticket
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            loading={revoking}
            onClick={() => void handleConfirmRevoke()}
          >
            Revoke Ticket
          </Button>
        </div>
      </Dialog>
    </section>
  );
}
