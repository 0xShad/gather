"use client";

import * as React from "react";
import Link from "next/link";
import { Calendar } from "iconoir-react";
import { EventCard } from "@/components/events/event-card";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchPillInput } from "@/components/ui/input";
import { INPUT_LIMITS, validateSearchQuery } from "@/lib/validation";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme/theme-provider";
import { SoundToggle } from "@/components/sound/sound-provider";
import { SiteFooter } from "@/components/layout/site-footer";
import type { Page } from "@/lib/api-client";
import { peekCache, subscribeCache } from "@/lib/client-cache";
import { listPublicEvents, type EventItem } from "@/lib/events-client";

export interface PublicEventsExplorerProps {
  initialEvents?: EventItem[];
  initialNextCursor?: string | null;
}

function buildPublicEventsKey(query: string, upcomingOnly: boolean): string {
  const params = new URLSearchParams();
  if (query) params.set("search", query);
  params.set("upcomingOnly", String(upcomingOnly));
  params.set("limit", "12");
  return `/api/v1/public/events?${params.toString()}`;
}

export function PublicEventsExplorer({
  initialEvents,
  initialNextCursor = null,
}: PublicEventsExplorerProps) {
  const [searchInput, setSearchInput] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [upcomingOnly, setUpcomingOnly] = React.useState(true);
  const publicEventsKey = buildPublicEventsKey(query, upcomingOnly);

  const initialCached = React.useMemo(() => {
    if (initialEvents !== undefined) return null;
    return peekCache<Page<EventItem>>(publicEventsKey)?.data ?? null;
  }, [initialEvents, publicEventsKey]);

  const [events, setEvents] = React.useState<EventItem[]>(
    initialEvents ?? initialCached?.items ?? []
  );
  const [cursor, setCursor] = React.useState<string | null>(
    initialEvents !== undefined ? initialNextCursor : (initialCached?.nextCursor ?? null)
  );
  const [loading, setLoading] = React.useState(
    initialEvents === undefined && initialCached === null
  );
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);
  const skipInitialFetchRef = React.useRef(initialEvents !== undefined);

  React.useEffect(() => {
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }

    const cached = peekCache<Page<EventItem>>(publicEventsKey);
    if (cached) {
      setEvents(cached.data.items);
      setCursor(cached.data.nextCursor);
      setLoading(false);
    } else {
      setLoading(true);
    }

    const ctrl = new AbortController();
    const unsub = subscribeCache<Page<EventItem>>(publicEventsKey, (page) => {
      setEvents(page.items);
      setCursor(page.nextCursor);
      setError(null);
      setLoading(false);
    });

    listPublicEvents({ q: query || undefined, upcoming: upcomingOnly, limit: 12 }, ctrl.signal)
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
    return () => {
      ctrl.abort();
      unsub();
    };
  }, [query, upcomingOnly, publicEventsKey, attempt]);

  async function handleLoadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      const page = await listPublicEvents({
        q: query || undefined,
        upcoming: upcomingOnly,
        cursor,
        limit: 12,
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
    if (validateSearchQuery(searchInput) !== null) return;
    setQuery(searchInput.trim());
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <header className="glass-surface sticky top-0 z-30 border-b border-[var(--border-hairline)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/gather_icon.png"
              alt="Gather"
              width={24}
              height={24}
              className="h-6 w-6 rounded-[6px] object-cover"
            />
            <span className="text-[16px] font-bold tracking-[-0.03em] text-[var(--ink-primary)]">
              Gather
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <SoundToggle />
            <Link
              href="/me/registrations"
              className="hidden rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] sm:inline-flex"
            >
              My Tickets
            </Link>
            <Link href="/login" className={buttonClasses("primary", "sm", "rounded-full")}>
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 pb-16 sm:px-6">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              Public Directory
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[38px]">
              Discover Events
            </h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Browse upcoming workshops, summits, and community gatherings.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex w-full gap-2 sm:w-auto">
            <SearchPillInput
              value={searchInput}
              onChange={setSearchInput}
              onClear={() => setQuery("")}
              maxLength={INPUT_LIMITS.search.queryMax}
              placeholder="Search events..."
              aria-label="Search events"
              className="w-full sm:w-72"
            />
            <Button type="submit" variant="secondary" className="rounded-full">
              Search
            </Button>
          </form>
        </div>

        <div className="mb-6 flex items-center justify-between">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={upcomingOnly}
              onChange={(e) => setUpcomingOnly(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-primary)]"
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
              className="text-xs font-semibold text-[var(--accent-ink)] hover:underline"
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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-48 w-full rounded-[22px]" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />}
            title="No events found"
            description={
              query
                ? `No events matched "${query}". Try a different search term.`
                : "There are no public events available right now."
            }
          />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
      <SiteFooter />
    </div>
  );
}
