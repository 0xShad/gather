"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, MapPin } from "iconoir-react";
import { TimezoneDate } from "@/components/events/timezone-date";
import { QrScanner } from "@/components/scanner/qr-scanner";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getEvent, type EventItem } from "@/lib/events-client";

export default function EventScannerPage() {
  const { orgId, eventId } = useParams<{ orgId: string; eventId: string }>();
  const [event, setEvent] = React.useState<EventItem | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    getEvent(eventId, ctrl.signal)
      .then((data) => {
        setEvent(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) {
          setError((err as Error).message || "Failed to load event.");
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [eventId, attempt]);

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/orgs/${orgId}/events/${eventId}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
          <span>Back to event</span>
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      ) : error ? (
        <div className="space-y-3">
          <Alert kind="error">{error}</Alert>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className={buttonClasses("primary", "md", "rounded-full px-5")}
            >
              Retry
            </button>
            <Link
              href={`/orgs/${orgId}/events/${eventId}`}
              className={buttonClasses("outline", "md", "rounded-full px-5")}
            >
              Back to event
            </Link>
          </div>
        </div>
      ) : event ? (
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
            Door Check-In
          </p>
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-3xl">
            {event.title}
          </h1>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <TimezoneDate iso={event.startsAt} />
            </span>
            {event.venueName ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                {event.venueName}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {error ? null : <QrScanner eventId={eventId} />}
    </div>
  );
}
