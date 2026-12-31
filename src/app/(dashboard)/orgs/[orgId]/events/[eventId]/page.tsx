"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, Download, EditPencil, QrCode } from "iconoir-react";
import { motion, useReducedMotion } from "motion/react";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { FloatingToast, type ToastMessage } from "@/components/ui/toast";
import { AttendeeTable, type CheckInFilter } from "@/components/attendance/attendee-table";
import { MetricsCards } from "@/components/attendance/metrics-cards";
import { RecentCheckIns } from "@/components/attendance/recent-check-ins";
import { StaffAssignmentPanel } from "@/components/attendance/staff-assignment-panel";
import { ActivityAreaChart } from "@/components/charts/activity-area-chart";
import { AttendanceRadialCard } from "@/components/charts/attendance-radial-card";
import { EventStatusBadge } from "@/components/events/event-status-badge";
import { TimezoneDate } from "@/components/events/timezone-date";
import { listMembers, type Member, type Page } from "@/lib/api-client";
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
import { peekCache, subscribeCache } from "@/lib/client-cache";
import { getEvent, type EventItem } from "@/lib/events-client";
import { revokeTicket } from "@/lib/tickets-client";

const POLL_INTERVAL_MS = 15_000;

interface SseAttendanceSnapshot {
  eventId: string;
  totalRegistrations: number;
  checkedInCount: number;
  capacity: number | null;
  updatedAt: string;
}

function unwrapEvent(raw: EventItem | { event: EventItem }): EventItem {
  return raw && typeof raw === "object" && "event" in raw ? raw.event : raw;
}

function unwrapStaff(
  raw: { staff: EventStaffMember[] } | EventStaffMember[] | Page<EventStaffMember>
): EventStaffMember[] {
  if (Array.isArray(raw)) return raw;
  if ("staff" in raw) return raw.staff;
  return raw.items;
}

function buildAttendeesKey(
  eventId: string,
  search: string,
  status: RegistrationStatus | "",
  checkedIn: boolean | undefined
): string {
  const base = `/api/v1/events/${encodeURIComponent(eventId)}/attendees`;
  const params = new URLSearchParams();
  params.set("limit", "25");
  if (search.trim()) params.set("search", search.trim());
  if (status) params.set("status", status);
  if (checkedIn !== undefined) params.set("checkedIn", String(checkedIn));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export default function OrganizerEventDashboardPage() {
  const params = useParams<{ orgId: string; eventId: string }>();
  const orgId = params.orgId;
  const eventId = params.eventId;
  const prefersReducedMotion = useReducedMotion();

  const eventKey = `/api/v1/events/${encodeURIComponent(eventId)}`;
  const summaryKey = `/api/v1/events/${encodeURIComponent(eventId)}/analytics/summary`;
  const recentKey = `/api/v1/events/${encodeURIComponent(eventId)}/check-ins/recent?limit=10`;
  const staffKey = `/api/v1/events/${encodeURIComponent(eventId)}/staff`;
  const orgMembersKey = `/api/v1/organizations/${encodeURIComponent(orgId)}/members?limit=100`;

  const [event, setEvent] = React.useState<EventItem | null>(() => {
    const cached = peekCache<EventItem | { event: EventItem }>(eventKey);
    return cached ? unwrapEvent(cached.data) : null;
  });
  const [eventLoading, setEventLoading] = React.useState(
    () => peekCache<EventItem | { event: EventItem }>(eventKey) === null
  );
  const [eventError, setEventError] = React.useState<string | null>(null);

  const [summary, setSummary] = React.useState<EventAnalyticsSummary | null>(
    () => peekCache<EventAnalyticsSummary>(summaryKey)?.data ?? null
  );
  const [summaryLoading, setSummaryLoading] = React.useState(
    () => peekCache<EventAnalyticsSummary>(summaryKey) === null
  );
  const [summaryError, setSummaryError] = React.useState<string | null>(null);

  const [recentCheckIns, setRecentCheckIns] = React.useState<RecentCheckInItem[]>(
    () => peekCache<Page<RecentCheckInItem>>(recentKey)?.data.items ?? []
  );
  const [recentLoading, setRecentLoading] = React.useState(
    () => peekCache<Page<RecentCheckInItem>>(recentKey) === null
  );
  const [recentRefreshing, setRecentRefreshing] = React.useState(false);
  const [recentError, setRecentError] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<RegistrationStatus | "">("");
  const [checkInFilter, setCheckInFilter] = React.useState<CheckInFilter>("ALL");

  const checkedInQueryParam = React.useMemo(() => {
    if (checkInFilter === "CHECKED_IN") return true;
    if (checkInFilter === "NOT_CHECKED_IN") return false;
    return undefined;
  }, [checkInFilter]);

  const attendeesKey = buildAttendeesKey(eventId, search, statusFilter, checkedInQueryParam);

  const [attendees, setAttendees] = React.useState<EventAttendeeItem[]>(
    () => peekCache<Page<EventAttendeeItem>>(attendeesKey)?.data.items ?? []
  );
  const [attendeesCursor, setAttendeesCursor] = React.useState<string | null>(
    () => peekCache<Page<EventAttendeeItem>>(attendeesKey)?.data.nextCursor ?? null
  );
  const [attendeesLoading, setAttendeesLoading] = React.useState(
    () => peekCache<Page<EventAttendeeItem>>(attendeesKey) === null
  );
  const [attendeesLoadingMore, setAttendeesLoadingMore] = React.useState(false);
  const [attendeesError, setAttendeesError] = React.useState<string | null>(null);

  const [staff, setStaff] = React.useState<EventStaffMember[]>(() => {
    const cached = peekCache<
      { staff: EventStaffMember[] } | EventStaffMember[] | Page<EventStaffMember>
    >(staffKey);
    return cached ? unwrapStaff(cached.data) : [];
  });
  const [orgMembers, setOrgMembers] = React.useState<Member[]>(
    () => peekCache<Page<Member>>(orgMembersKey)?.data.items ?? []
  );
  const [staffLoading, setStaffLoading] = React.useState(
    () => peekCache(staffKey) === null || peekCache(orgMembersKey) === null
  );
  const [staffError, setStaffError] = React.useState<string | null>(null);

  const [liveUpdates, setLiveUpdates] = React.useState(true);
  const [sseConnected, setSseConnected] = React.useState(false);
  const [sseFallbackPolling, setSseFallbackPolling] = React.useState(false);
  const lastSnapshotCheckedInRef = React.useRef<number | null>(null);
  const [exporting, setExporting] = React.useState(false);
  const [toast, setToast] = React.useState<ToastMessage | null>(null);
  const [exportError, setExportError] = React.useState<string | null>(null);
  const [coverImgError, setCoverImgError] = React.useState(false);

  React.useEffect(() => {
    setCoverImgError(false);
  }, [event?.coverImageUrl]);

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
        lastSnapshotCheckedInRef.current = summaryData.checkedInCount;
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

    const cachedEvent = peekCache<EventItem | { event: EventItem }>(eventKey);
    if (cachedEvent) {
      setEvent(unwrapEvent(cachedEvent.data));
      setEventLoading(false);
    } else {
      setEventLoading(true);
    }

    const unsubEvent = subscribeCache<EventItem | { event: EventItem }>(eventKey, (raw) => {
      setEvent(unwrapEvent(raw));
      setEventError(null);
      setEventLoading(false);
    });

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

    const cachedStaff = peekCache<
      { staff: EventStaffMember[] } | EventStaffMember[] | Page<EventStaffMember>
    >(staffKey);
    const cachedMembers = peekCache<Page<Member>>(orgMembersKey);
    if (cachedStaff && cachedMembers) {
      setStaff(unwrapStaff(cachedStaff.data));
      setOrgMembers(cachedMembers.data.items);
      setStaffLoading(false);
    } else {
      setStaffLoading(true);
    }

    const unsubStaff = subscribeCache<
      { staff: EventStaffMember[] } | EventStaffMember[] | Page<EventStaffMember>
    >(staffKey, (raw) => {
      setStaff(unwrapStaff(raw));
      setStaffError(null);
    });
    const unsubMembers = subscribeCache<Page<Member>>(orgMembersKey, (page) => {
      setOrgMembers(page.items);
      setStaffError(null);
    });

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

    return () => {
      controller.abort();
      unsubEvent();
      unsubStaff();
      unsubMembers();
    };
  }, [eventId, orgId, eventKey, staffKey, orgMembersKey]);

  React.useEffect(() => {
    const unsubSummary = subscribeCache<EventAnalyticsSummary>(summaryKey, (data) => {
      setSummary(data);
      setSummaryError(null);
      setSummaryLoading(false);
      lastSnapshotCheckedInRef.current = data.checkedInCount;
    });
    const unsubRecent = subscribeCache<Page<RecentCheckInItem>>(recentKey, (page) => {
      setRecentCheckIns(page.items);
      setRecentError(null);
      setRecentLoading(false);
    });

    void fetchSummaryAndRecent(false);
    return () => {
      unsubSummary();
      unsubRecent();
    };
  }, [fetchSummaryAndRecent, summaryKey, recentKey]);

  React.useEffect(() => {
    if (!liveUpdates) {
      setSseConnected(false);
      setSseFallbackPolling(false);
      return;
    }

    if (typeof EventSource === "undefined") {
      setSseConnected(false);
      setSseFallbackPolling(true);
      return;
    }

    const eventSource = new EventSource(`/api/v1/events/${encodeURIComponent(eventId)}/stream`, {
      withCredentials: true,
    });

    const handleOpen = () => {
      setSseConnected(true);
      setSseFallbackPolling(false);
    };

    const handleSnapshot = (event: MessageEvent<string>) => {
      setSseConnected(true);
      setSseFallbackPolling(false);

      try {
        const snapshot = JSON.parse(event.data) as SseAttendanceSnapshot;
        const remainingCapacity =
          snapshot.capacity !== null
            ? Math.max(0, snapshot.capacity - snapshot.totalRegistrations)
            : null;
        const attendanceRate =
          snapshot.totalRegistrations > 0
            ? Math.round((snapshot.checkedInCount / snapshot.totalRegistrations) * 1000) / 10
            : 0;

        setSummary((prev) => ({
          eventId: snapshot.eventId,
          totalRegistrations: snapshot.totalRegistrations,
          canceledRegistrations: prev?.canceledRegistrations ?? 0,
          checkedInCount: snapshot.checkedInCount,
          capacity: snapshot.capacity,
          remainingCapacity,
          attendanceRate,
          recentCheckIns: prev?.recentCheckIns ?? [],
          dailySeries: prev?.dailySeries,
        }));
        setSummaryError(null);

        if (
          lastSnapshotCheckedInRef.current !== null &&
          snapshot.checkedInCount !== lastSnapshotCheckedInRef.current
        ) {
          void listRecentCheckIns(eventId, { limit: 10 })
            .then((recentData) => {
              setRecentCheckIns(recentData.items);
              setRecentError(null);
            })
            .catch(() => {
              // Keep existing recent check-ins on transient refresh failure.
            });
        }
        lastSnapshotCheckedInRef.current = snapshot.checkedInCount;
      } catch {
        // Ignore malformed SSE payload.
      }
    };

    const handleError = () => {
      setSseConnected(false);
      setSseFallbackPolling(true);
    };

    eventSource.addEventListener("open", handleOpen);
    eventSource.addEventListener("snapshot", handleSnapshot as EventListener);
    eventSource.addEventListener("error", handleError);

    return () => {
      eventSource.removeEventListener("open", handleOpen);
      eventSource.removeEventListener("snapshot", handleSnapshot as EventListener);
      eventSource.removeEventListener("error", handleError);
      eventSource.close();
      setSseConnected(false);
    };
  }, [eventId, liveUpdates]);

  React.useEffect(() => {
    if (!liveUpdates || !sseFallbackPolling) return;
    const timer = setInterval(() => {
      void fetchSummaryAndRecent(true);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [liveUpdates, sseFallbackPolling, fetchSummaryAndRecent]);

  React.useEffect(() => {
    const cached = peekCache<Page<EventAttendeeItem>>(attendeesKey);
    if (cached) {
      setAttendees(cached.data.items);
      setAttendeesCursor(cached.data.nextCursor);
      setAttendeesLoading(false);
    } else {
      setAttendeesLoading(true);
    }

    const controller = new AbortController();
    const unsub = subscribeCache<Page<EventAttendeeItem>>(attendeesKey, (page) => {
      setAttendees(page.items);
      setAttendeesCursor(page.nextCursor);
      setAttendeesError(null);
      setAttendeesLoading(false);
    });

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

    return () => {
      controller.abort();
      unsub();
    };
  }, [eventId, search, statusFilter, checkedInQueryParam, attendeesKey]);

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

  async function handleRevokeTicket(ticketId: string) {
    await revokeTicket(ticketId);
    setAttendees((prev) =>
      prev.map((item) =>
        item.ticket?.id === ticketId
          ? { ...item, ticket: { ...item.ticket, status: "REVOKED" } }
          : item
      )
    );
    void fetchSummaryAndRecent(true);
    setToast({
      id: String(Date.now()),
      message: "Ticket revoked",
      kind: "success",
    });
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
              <div className="flex items-start gap-3.5">
                {event.coverImageUrl && !coverImgError ? (
                  <div className="h-16 w-28 shrink-0 overflow-hidden rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={event.coverImageUrl}
                      alt={`${event.title} cover`}
                      onError={() => setCoverImgError(true)}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : null}
                <div className="space-y-1.5">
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
                </div>
              </div>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-semibold text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={liveUpdates}
              onChange={(e) => setLiveUpdates(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
            />
            <span>Live updates</span>
            {liveUpdates && sseConnected ? (
              <Badge tone="positive" dot>
                Live
              </Badge>
            ) : null}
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

      {/* BoardUI Charts Row + Vertical Quick-Launch Scanner Card */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_272px]">
        <ActivityAreaChart
          data={summary?.dailySeries ?? []}
          eyebrow="Event Timeline"
          subtitle="14-day registration & check-in trend"
          loading={summaryLoading && !summary}
        />

        <AttendanceRadialCard
          checkedIn={summary?.checkedInCount ?? 0}
          registered={summary?.totalRegistrations ?? 0}
          loading={summaryLoading && !summary}
        />

        <aside className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-[22px] bg-gradient-to-b from-[#ea580c] via-[#f97316] to-[#c2410c] p-5 text-white">
          {!prefersReducedMotion ? (
            <motion.div
              aria-hidden="true"
              initial={{ x: "-100%" }}
              animate={{ x: "100%" }}
              transition={{
                repeat: Infinity,
                repeatDelay: 3.4,
                duration: 2.0,
                ease: "easeInOut",
              }}
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(110deg,transparent_25%,rgba(255,255,255,0.08)_42%,rgba(255,255,255,0.22)_50%,rgba(255,255,255,0.08)_58%,transparent_75%)]"
            />
          ) : null}

          <div className="relative z-10 space-y-2.5">
            <span className="block text-[10px] font-semibold tracking-[0.08em] text-white/80 uppercase">
              Gate Operations
            </span>
            <h2 className="text-xl leading-[1.2] font-bold tracking-[-0.02em]">
              Launch Mobile QR Scanner
            </h2>
            <p className="text-xs leading-relaxed text-white/85">
              Verify attendee passes in real time with atomic duplicate-scan protection.
            </p>
          </div>

          <Link
            href={`/orgs/${orgId}/events/${eventId}/scanner`}
            className="relative z-10 flex items-center justify-between rounded-[12px] bg-white px-4 py-2.5 text-xs font-semibold text-[#111214] transition-opacity hover:opacity-90"
          >
            <span className="inline-flex items-center gap-2">
              <QrCode className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              Open Scanner
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          </Link>
        </aside>
      </div>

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
            onRevokeTicket={handleRevokeTicket}
          />
        </div>

        <div className="space-y-5">
          <RecentCheckIns
            items={recentCheckIns}
            loading={recentLoading}
            refreshing={recentRefreshing}
            error={recentError}
            autoRefreshEnabled={liveUpdates}
            liveConnected={liveUpdates && sseConnected}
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
