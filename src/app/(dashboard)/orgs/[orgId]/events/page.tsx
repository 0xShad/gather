"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Calendar, Plus } from "iconoir-react";
import { EventStatusBadge, EventVisibilityBadge } from "@/components/events/event-status-badge";
import { TimezoneDate } from "@/components/events/timezone-date";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchPillInput } from "@/components/ui/input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { FloatingToast, type ToastMessage } from "@/components/ui/toast";
import { listOrgEvents, publishEvent, type EventItem, type EventStatus } from "@/lib/events-client";

const STATUS_FILTERS: Array<{ label: string; value: EventStatus | "ALL" }> = [
  { label: "All", value: "ALL" },
  { label: "Draft", value: "DRAFT" },
  { label: "Published", value: "PUBLISHED" },
  { label: "Cancelled", value: "CANCELED" },
  { label: "Completed", value: "COMPLETED" },
];

export default function OrgEventsPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const [events, setEvents] = React.useState<EventItem[]>([]);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<EventStatus | "ALL">("ALL");
  const [searchInput, setSearchInput] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<ToastMessage | null>(null);
  const [publishingId, setPublishingId] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  const apiStatus = statusFilter === "ALL" ? "" : statusFilter;

  React.useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    listOrgEvents(orgId, { status: apiStatus, q: query || undefined }, ctrl.signal)
      .then((page) => {
        setEvents(page.items);
        setCursor(page.nextCursor);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) {
          setError((err as Error).message || "Failed to load events");
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [orgId, apiStatus, query, attempt]);

  async function handleLoadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      const page = await listOrgEvents(orgId, {
        status: apiStatus,
        q: query || undefined,
        cursor,
      });
      setEvents((prev) => [...prev, ...page.items]);
      setCursor(page.nextCursor);
    } catch (err) {
      setActionError((err as Error).message || "Failed to load more events");
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleQuickPublish(eventId: string) {
    setActionError(null);
    setPublishingId(eventId);
    try {
      const updated = await publishEvent(eventId);
      setEvents((prev) => prev.map((ev) => (ev.id === eventId ? updated : ev)));
      setToast({
        id: String(Date.now()),
        message: `Published "${updated.title}"`,
        kind: "success",
      });
    } catch (err) {
      setActionError((err as Error).message || "Failed to publish event");
    } finally {
      setPublishingId(null);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setQuery(searchInput.trim());
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[38px]">
            Events
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Create, publish, and manage your organization&apos;s events.
          </p>
        </div>

        <Link href={`/orgs/${orgId}/events/new`} className={buttonClasses("primary", "md")}>
          <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>Create Event</span>
        </Link>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedTabs
          layoutId="org-events-status-tabs"
          items={STATUS_FILTERS}
          value={statusFilter}
          onChange={setStatusFilter}
        />

        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <SearchPillInput
            value={searchInput}
            onChange={setSearchInput}
            onClear={() => setQuery("")}
            placeholder="Search events..."
            aria-label="Search organization events"
            className="w-full sm:w-64"
          />
          <Button type="submit" variant="secondary" className="rounded-full">
            Search
          </Button>
        </form>
      </div>

      {actionError ? <Alert kind="error">{actionError}</Alert> : null}
      {error ? (
        <Alert kind="error">
          <div className="flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => setAttempt((a) => a + 1)}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-16 w-full rounded-[18px]" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />}
          title="No events yet"
          description="Create your first draft event to start configuring schedules and capacity."
          action={
            <Link href={`/orgs/${orgId}/events/new`} className={buttonClasses("primary", "md")}>
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>Create Event</span>
            </Link>
          }
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-[22px] bg-[var(--surface-subtle)] p-2">
            <div className="overflow-hidden rounded-[18px] bg-[var(--surface-elevated)]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border-hairline)] text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                  <tr>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Starts</th>
                    <th className="px-4 py-3">Capacity</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {events.map((ev) => (
                    <tr
                      key={ev.id}
                      className="transition-colors hover:bg-[var(--surface-subtle)]/60"
                    >
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/orgs/${orgId}/events/${ev.id}`}
                          className="font-semibold text-[var(--ink-primary)] transition-colors hover:text-[var(--accent-ink)] hover:underline"
                        >
                          {ev.title}
                        </Link>
                        <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                          /{ev.slug}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[var(--ink-secondary)]">
                        <TimezoneDate iso={ev.startsAt} />
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[var(--ink-secondary)] tabular-nums">
                        {ev.registeredCount ?? 0} / {ev.capacity}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <EventStatusBadge status={ev.status} />
                          <EventVisibilityBadge visibility={ev.visibility} />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {ev.status === "DRAFT" ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={publishingId === ev.id}
                              onClick={() => handleQuickPublish(ev.id)}
                            >
                              Publish
                            </Button>
                          ) : null}
                          <Link
                            href={`/orgs/${orgId}/events/${ev.id}`}
                            className={buttonClasses("primary", "sm")}
                          >
                            Dashboard
                          </Link>
                          <Link
                            href={`/orgs/${orgId}/events/${ev.id}/edit`}
                            className={buttonClasses("outline", "sm")}
                          >
                            Edit
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {cursor ? (
            <div className="flex justify-center">
              <Button variant="outline" onClick={handleLoadMore} loading={loadingMore}>
                Load more
              </Button>
            </div>
          ) : null}
        </>
      )}

      <FloatingToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
