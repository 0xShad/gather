"use client";

import * as React from "react";
import Link from "next/link";
import { Calendar, Search } from "lucide-react";
import { EventCard } from "@/components/events/event-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { listPublicEvents, type EventItem } from "@/lib/events-client";

export default function PublicEventsPage() {
  const [events, setEvents] = React.useState<EventItem[]>([]);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const [searchInput, setSearchInput] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [upcomingOnly, setUpcomingOnly] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    listPublicEvents({ q: query || undefined, upcoming: upcomingOnly }, ctrl.signal)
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
  }, [query, upcomingOnly, attempt]);

  async function handleLoadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      const page = await listPublicEvents({
        q: query || undefined,
        upcoming: upcomingOnly,
        cursor,
      });
      setEvents((prev) => [...prev, ...page.items]);
      setCursor(page.nextCursor);
      setError(null);
    } catch (err) {
      setError((err as Error).message || "Failed to load more events");
    } finally {
      setLoadingMore(false);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setQuery(searchInput.trim());
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-bold tracking-tight text-slate-900">
            Gather
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/sign-in"
              className="text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Discover Events
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Browse upcoming workshops, summits, and community gatherings.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex w-full gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search events..."
                aria-label="Search events"
                className="pl-9"
              />
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>
        </div>

        <div className="mb-6 flex items-center justify-between">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={upcomingOnly}
              onChange={(e) => setUpcomingOnly(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
            />
            Upcoming events only
          </label>
          {query ? (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setQuery("");
              }}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Clear search
            </button>
          ) : null}
        </div>

        {error ? (
          <Alert kind="error" className="mb-6">
            <div className="flex items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="outline" onClick={() => setAttempt((a) => a + 1)}>
                Retry
              </Button>
            </div>
          </Alert>
        ) : null}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-48 w-full rounded-xl" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-8 w-8" aria-hidden="true" />}
            title="No events found"
            description={
              query
                ? `No events matched "${query}". Try a different search term.`
                : "There are no public events available right now."
            }
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((ev) => (
                <EventCard key={ev.id} event={ev} href={`/events/${ev.id}`} />
              ))}
            </div>

            {cursor ? (
              <div className="mt-8 flex justify-center">
                <Button variant="outline" onClick={handleLoadMore} loading={loadingMore}>
                  Load more events
                </Button>
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
