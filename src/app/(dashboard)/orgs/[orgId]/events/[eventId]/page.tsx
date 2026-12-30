"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Download, EditPencil, QrCode } from "iconoir-react";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FloatingToast, type ToastMessage } from "@/components/ui/toast";
import { AttendeeTable, type CheckInFilter } from "@/components/attendance/attendee-table";
import { MetricsCards } from "@/components/attendance/metrics-cards";
import { RecentCheckIns } from "@/components/attendance/recent-check-ins";
import { StaffAssignmentPanel } from "@/components/attendance/staff-assignment-panel";
import { EventStatusBadge } from "@/components/events/event-status-badge";
import { TimezoneDate } from "@/components/events/timezone-date";
import { listMembers, type Member } from "@/lib/api-client";
import {
  assignEventStaff,
  exportEventAttendeesCsv,
  getEventAnalyticsSummary,
  listEventAttendees,
  listEventStaff,
  listRecentCheckIns,
  removeEventStaff,
  type EventAnalyticsSummary,
  type EventAttendeeItem,
  type EventStaffMember,
  type RecentCheckInItem,
  type RegistrationStatus,
} from "@/lib/attendance-client";
import { getEvent, type EventItem } from "@/lib/events-client";

const POLL_INTERVAL_MS = 15_000;

export default function OrganizerEventDashboardPage() {
  const params = useParams<{ orgId: string; eventId: string }>();
  const orgId = params.orgId;
  const eventId = params.eventId;

  const [event, setEvent] = React.useState<EventItem | null>(null);
  const [eventLoading, setEventLoading] = React.useState(true);
  const [eventError, setEventError] = React.useState<string | null>(null);

  const [summary, setSummary] = React.useState<EventAnalyticsSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = React.useState(true);
  const [summaryError, setSummaryError] = React.useState<string | null>(null);

  const [recentCheckIns, setRecentCheckIns] = React.useState<RecentCheckInItem[]>([]);
  const [recentLoading, setRecentLoading] = React.useState(true);
  const [recentRefreshing, setRecentRefreshing] = React.useState(false);
  const [recentError, setRecentError] = React.useState<string | null>(null);

  const [attendees, setAttendees] = React.useState<EventAttendeeItem[]>([]);
  const [attendeesCursor, setAttendeesCursor] = React.useState<string | null>(null);
  const [attendeesLoading, setAttendeesLoading] = React.useState(true);
  const [attendeesLoadingMore, setAttendeesLoadingMore] = React.useState(false);
  const [attendeesError, setAttendeesError] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<RegistrationStatus | "">("");
  const [checkInFilter, setCheckInFilter] = React.useState<CheckInFilter>("ALL");

  const [staff, setStaff] = React.useState<EventStaffMember[]>([]);
  const [orgMembers, setOrgMembers] = React.useState<Member[]>([]);
  const [staffLoading, setStaffLoading] = React.useState(true);
  const [staffError, setStaffError] = React.useState<string | null>(null);

  const [autoPoll, setAutoPoll] = React.useState(true);
  const [exporting, setExporting] = React.useState(false);
  const [toast, setToast] = React.useState<ToastMessage | null>(null);
  const [exportError, setExportError] = React.useState<string | null>(null);

  const checkedInQueryParam = React.useMemo(() => {
    if (checkInFilter === "CHECKED_IN") return true;
    if (checkInFilter === "NOT_CHECKED_IN") return false;
    return undefined;
  }, [checkInFilter]);

  const fetchSummaryAndRecent = React.useCallback(
    async (isBackground = false) => {
      if (isBackground) {
        setRecentRefreshing(true);
      }
      try {
        const [summaryData, recentData] = await Promise.all([
          getEventAnalyticsSummary(eventId),
          listRecentCheckIns(eventId, { limit: 10 }),
        ]);
        setSummary(summaryData);
        setSummaryError(null);
        setRecentCheckIns(recentData.items);
        setRecentError(null);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load attendance data.";
        setSummaryError(msg);
        setRecentError(msg);
      } finally {
        setSummaryLoading(false);
        setRecentLoading(false);
        setRecentRefreshing(false);
      }
    },
    [eventId]
  );

  React.useEffect(() => {
    const controller = new AbortController();

    setEventLoading(true);
    getEvent(eventId, controller.signal)
      .then((data) => {
        setEvent(data);
        setEventError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setEventError(err instanceof Error ? err.message : "Failed to load event.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setEventLoading(false);
      });

    setStaffLoading(true);
    Promise.all([
      listEventStaff(eventId, controller.signal),
      listMembers(orgId, { limit: 100 }, controller.signal),
    ])
      .then(([staffData, membersPage]) => {
        setStaff(staffData);
        setOrgMembers(membersPage.items);
        setStaffError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setStaffError(err instanceof Error ? err.message : "Failed to load staff.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setStaffLoading(false);
      });

    return () => controller.abort();
  }, [eventId, orgId]);

  React.useEffect(() => {
    void fetchSummaryAndRecent(false);
    if (!autoPoll) return;
    const timer = setInterval(() => {
      void fetchSummaryAndRecent(true);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [autoPoll, fetchSummaryAndRecent]);

  React.useEffect(() => {
    const controller = new AbortController();
    setAttendeesLoading(true);
    listEventAttendees(
      eventId,
      {
        limit: 25,
        search,
        status: statusFilter,
        checkedIn: checkedInQueryParam,
      },
      controller.signal
    )
      .then((page) => {
        setAttendees(page.items);
        setAttendeesCursor(page.nextCursor);
        setAttendeesError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setAttendeesError(err instanceof Error ? err.message : "Failed to load attendees.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setAttendeesLoading(false);
      });

    return () => controller.abort();
  }, [eventId, search, statusFilter, checkedInQueryParam]);

  async function handleLoadMoreAttendees() {
    if (!attendeesCursor || attendeesLoadingMore) return;
    setAttendeesLoadingMore(true);
    try {
      const page = await listEventAttendees(eventId, {
        cursor: attendeesCursor,
        limit: 25,
        search,
        status: statusFilter,
        checkedIn: checkedInQueryParam,
      });
      setAttendees((prev) => [...prev, ...page.items]);
      setAttendeesCursor(page.nextCursor);
      setAttendeesError(null);
    } catch (err) {
      setAttendeesError(err instanceof Error ? err.message : "Failed to load more attendees.");
    } finally {
      setAttendeesLoadingMore(false);
    }
  }

  async function handleExportCsv() {
    setExporting(true);
    setExportError(null);
    try {
      const { filename } = await exportEventAttendeesCsv(eventId, {
        status: statusFilter,
        checkedIn: checkedInQueryParam,
      });
      setToast({
        id: String(Date.now()),
        message: `Downloaded ${filename}`,
        kind: "success",
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Failed to export CSV.");
    } finally {
      setExporting(false);
    }
  }

  async function handleAssignStaff(userId: string) {
    const created = await assignEventStaff(eventId, userId);
    setStaff((prev) => [...prev, created]);
  }

  async function handleRemoveStaff(userId: string) {
    await removeEventStaff(eventId, userId);
    setStaff((prev) => prev.filter((item) => item.userId !== userId));
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          {eventLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-4 w-48" />
            </div>
          ) : eventError ? (
            <Alert kind="error">{eventError}</Alert>
          ) : event ? (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-3xl font-bold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[38px]">
                  {event.title}
                </h1>
                <EventStatusBadge status={event.status} />
              </div>
              <p className="text-sm text-[var(--ink-muted)]">
                <TimezoneDate iso={event.startsAt} />
                {event.venueName ? ` · ${event.venueName}` : ""}
              </p>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-semibold text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={autoPoll}
              onChange={(e) => setAutoPoll(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
            />
            <span>Auto-refresh (15s)</span>
          </label>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={exporting}
          >
            <Download className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            <span>{exporting ? "Exporting..." : "Export CSV"}</span>
          </Button>

          <Link
            href={`/orgs/${orgId}/events/${eventId}/edit`}
            className={buttonClasses("outline", "sm")}
          >
            <EditPencil className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            <span>Edit Event</span>
          </Link>

          <Link
            href={`/orgs/${orgId}/events/${eventId}/scanner`}
            className={buttonClasses("primary", "sm")}
          >
            <QrCode className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            <span>Mobile Scanner</span>
          </Link>
        </div>
      </div>

      {exportError ? <Alert kind="error">{exportError}</Alert> : null}

      {/* 4-Column KPI Metric Bar */}
      <MetricsCards summary={summary} loading={summaryLoading} error={summaryError} />

      {/* Main grid: Attendee Table + Sidebar (Recent Check-Ins & Staff) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AttendeeTable
            items={attendees}
            loading={attendeesLoading}
            loadingMore={attendeesLoadingMore}
            error={attendeesError}
            hasMore={attendeesCursor !== null}
            search={search}
            statusFilter={statusFilter}
            checkInFilter={checkInFilter}
            onSearchChange={setSearch}
            onStatusFilterChange={setStatusFilter}
            onCheckInFilterChange={setCheckInFilter}
            onLoadMore={handleLoadMoreAttendees}
          />
        </div>

        <div className="space-y-5">
          <RecentCheckIns
            items={recentCheckIns}
            loading={recentLoading}
            refreshing={recentRefreshing}
            error={recentError}
            autoRefreshEnabled={autoPoll}
            onRefresh={() => void fetchSummaryAndRecent(true)}
          />

          <StaffAssignmentPanel
            staff={staff}
            orgMembers={orgMembers}
            loading={staffLoading}
            error={staffError}
            onAssign={handleAssignStaff}
            onRemove={handleRemoveStaff}
          />
        </div>
      </div>

      <FloatingToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
