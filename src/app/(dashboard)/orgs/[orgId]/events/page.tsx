"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Calendar, Plus, Search } from "lucide-react";
import { EventStatusBadge, EventVisibilityBadge } from "@/components/events/event-status-badge";
import { TimezoneDate } from "@/components/events/timezone-date";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { listOrgEvents, publishEvent, type EventItem, type EventStatus } from "@/lib/events-client";

const STATUS_FILTERS: Array<{ label: string; value: EventStatus | "" }> = [
  { label: "All statuses", value: "" },
  { label: "Draft", value: "DRAFT" },
  { label: "Published", value: "PUBLISHED" },
  { label: "Cancelled", value: "CANCELED" },
  { label: "Completed", value: "COMPLETED" },
];

export default function OrgEventsPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const [events, setEvents] = React.useState<EventItem[]>([]);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<EventStatus | "">("");
  const [searchInput, setSearchInput] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [publishingId, setPublishingId] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    listOrgEvents(orgId, { status: statusFilter, q: query || undefined }, ctrl.signal)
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
  }, [orgId, statusFilter, query, attempt]);

  async function handleLoadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      const page = await listOrgEvents(orgId, {
        status: statusFilter,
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
    setNotice(null);
    setPublishingId(eventId);
    try {
      const updated = await publishEvent(eventId);
      setEvents((prev) => prev.map((ev) => (ev.id === eventId ? updated : ev)));
      setNotice(`Published "${updated.title}".`);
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
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Events</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, publish, and manage your organization&apos;s events.
          </p>
        </div>

        <Link href={`/orgs/${orgId}/events/new`} className={buttonClasses("primary", "md")}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Event
        </Link>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search organization events..."
              aria-label="Search organization events"
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as EventStatus | "")}
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          {STATUS_FILTERS.map((f) => (
            <option key={f.value || "ALL"} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {notice ? <Alert kind="success">{notice}</Alert> : null}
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
            <Skeleton key={idx} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-8 w-8" aria-hidden="true" />}
          title="No events yet"
          description="Create your first draft event to start configuring schedules and capacity."
          action={
            <Link href={`/orgs/${orgId}/events/new`} className={buttonClasses("primary", "md")}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Event
            </Link>
          }
        />
      ) : (
        <>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Starts</th>
                    <th className="px-4 py-3">Capacity</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {events.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <Link
                          href={`/orgs/${orgId}/events/${ev.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-700 hover:underline"
                        >
                          {ev.title}
                        </Link>
                        <div className="text-xs text-slate-500">/{ev.slug}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <TimezoneDate iso={ev.startsAt} />
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {ev.registeredCount ?? 0} / {ev.capacity}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <EventStatusBadge status={ev.status} />
                          <EventVisibilityBadge visibility={ev.visibility} />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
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
          </Card>

          {cursor ? (
            <div className="flex justify-center">
              <Button variant="outline" onClick={handleLoadMore} loading={loadingMore}>
                Load more
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
