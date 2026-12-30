"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, MapPin } from "lucide-react";
import { TimezoneDate } from "@/components/events/timezone-date";
import { QrScanner } from "@/components/scanner/qr-scanner";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { getEvent, type EventItem } from "@/lib/events-client";

export default function EventScannerPage() {
  const { orgId, eventId } = useParams<{ orgId: string; eventId: string }>();
  const [event, setEvent] = React.useState<EventItem | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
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
  }, [eventId]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/orgs/${orgId}/events/${eventId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to event
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      ) : error ? (
        <Alert kind="error">{error}</Alert>
      ) : event ? (
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Check-In Scanner: {event.title}
          </h1>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <TimezoneDate iso={event.startsAt} />
            </span>
            {event.venueName ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                {event.venueName}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      <QrScanner eventId={eventId} />
    </div>
  );
}
