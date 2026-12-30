"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Calendar, Clock, MapPin, Ticket, Users } from "lucide-react";
import { EventStatusBadge } from "@/components/events/event-status-badge";
import { TimezoneDate } from "@/components/events/timezone-date";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import { getEvent, type EventItem } from "@/lib/events-client";
import { registerForEvent, type RegisterForEventResult } from "@/lib/tickets-client";

export default function PublicEventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const router = useRouter();
  const [event, setEvent] = React.useState<EventItem | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [submitting, setSubmitting] = React.useState(false);
  const [regResult, setRegResult] = React.useState<RegisterForEventResult | null>(null);
  const [alreadyRegistered, setAlreadyRegistered] = React.useState(false);
  const [regError, setRegError] = React.useState<string | null>(null);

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
          setError((err as Error).message || "Failed to load event");
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [eventId]);

  const remaining = event
    ? (event.remainingSlots ??
      (event.registeredCount !== undefined
        ? Math.max(0, event.capacity - event.registeredCount)
        : event.capacity))
    : 0;

  const isCancelled = event?.status === "CANCELLED" || (event?.status as string) === "CANCELED";
  const isFull = remaining <= 0;
  const canRegister = Boolean(
    event && event.status === "PUBLISHED" && !isFull && !regResult && !alreadyRegistered
  );

  async function handleRegister() {
    if (!event || submitting) return;
    setSubmitting(true);
    setRegError(null);
    setAlreadyRegistered(false);

    try {
      const result = await registerForEvent(event.id);
      setRegResult(result);
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              registeredCount:
                prev.registeredCount !== undefined ? prev.registeredCount + 1 : undefined,
              remainingSlots:
                prev.remainingSlots !== undefined
                  ? Math.max(0, prev.remainingSlots - 1)
                  : undefined,
            }
          : prev
      );
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          router.push(`/login?next=${encodeURIComponent(`/events/${event.id}`)}`);
          return;
        }
        if (err.code === "ALREADY_REGISTERED") {
          setAlreadyRegistered(true);
          return;
        }
        if (err.code === "EVENT_FULL") {
          setRegError("This event has reached full capacity.");
          setEvent((prev) => (prev ? { ...prev, remainingSlots: 0 } : prev));
          return;
        }
        setRegError(err.message);
      } else {
        setRegError("Unable to complete registration. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All events
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link
              href="/me/registrations"
              className="font-medium text-slate-600 hover:text-slate-900"
            >
              My Tickets
            </Link>
            <Link href="/" className="font-semibold text-slate-900">
              Gather
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        ) : error || !event ? (
          <Alert kind="error">{error ?? "Event not found"}</Alert>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <div>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <EventStatusBadge status={event.status} />
                  {event.organization?.name ? (
                    <span className="text-xs font-medium text-indigo-700">
                      Hosted by {event.organization.name}
                    </span>
                  ) : null}
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {event.title}
                </h1>
              </div>

              {isCancelled ? (
                <Alert kind="error">This event has been cancelled. Registration is closed.</Alert>
              ) : null}

              <Card>
                <CardHeader>
                  <CardTitle>About this event</CardTitle>
                </CardHeader>
                <CardContent>
                  {event.description ? (
                    <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {event.description}
                    </p>
                  ) : (
                    <p className="text-sm text-slate-500">No description provided.</p>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="space-y-4">
              <Card>
                <CardContent className="space-y-4">
                  <div className="space-y-3 text-sm text-slate-700">
                    <div className="flex items-start gap-2.5">
                      <Calendar
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-medium text-slate-900">Starts</p>
                        <TimezoneDate iso={event.startsAt} className="text-slate-600" />
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <Clock
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-medium text-slate-900">Ends</p>
                        <TimezoneDate iso={event.endsAt} className="text-slate-600" />
                      </div>
                    </div>

                    {event.venueName || event.venueAddress ? (
                      <div className="flex items-start gap-2.5">
                        <MapPin
                          className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                          aria-hidden="true"
                        />
                        <div>
                          <p className="font-medium text-slate-900">{event.venueName ?? "Venue"}</p>
                          {event.venueAddress ? (
                            <p className="text-slate-600">{event.venueAddress}</p>
                          ) : null}
                        </div>
                      </div>
                    ) : null}

                    <div className="flex items-start gap-2.5">
                      <Users
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-medium text-slate-900">Capacity</p>
                        <p className="text-slate-600">
                          {remaining} of {event.capacity} spots remaining
                        </p>
                      </div>
                    </div>

                    {event.registrationOpensAt || event.registrationClosesAt ? (
                      <div className="border-t border-slate-100 pt-3 text-xs text-slate-600">
                        <p className="font-medium text-slate-800">Registration window</p>
                        {event.registrationOpensAt ? (
                          <p className="mt-1">
                            Opens: <TimezoneDate iso={event.registrationOpensAt} />
                          </p>
                        ) : null}
                        {event.registrationClosesAt ? (
                          <p className="mt-0.5">
                            Closes: <TimezoneDate iso={event.registrationClosesAt} />
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {regResult ? (
                    <div className="space-y-3">
                      <Alert kind="success" title="You're registered!">
                        Your QR ticket has been issued.
                      </Alert>
                      <Link
                        href={`/me/registrations/${regResult.registration.id}/ticket`}
                        className={buttonClasses("primary", "md", "w-full")}
                      >
                        <Ticket className="h-4 w-4" aria-hidden="true" />
                        View QR Ticket
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  ) : alreadyRegistered ? (
                    <div className="space-y-3">
                      <Alert kind="info" title="Already registered">
                        You already have a registration for this event.
                      </Alert>
                      <Link
                        href="/me/registrations"
                        className={buttonClasses("outline", "md", "w-full")}
                      >
                        <Ticket className="h-4 w-4" aria-hidden="true" />
                        View My Registrations
                      </Link>
                    </div>
                  ) : (
                    <Button
                      className="w-full"
                      loading={submitting}
                      disabled={!canRegister}
                      onClick={handleRegister}
                    >
                      <Ticket className="h-4 w-4" aria-hidden="true" />
                      {isCancelled ? "Event Cancelled" : isFull ? "Sold Out" : "Register for Event"}
                    </Button>
                  )}

                  {regError ? <Alert kind="error">{regError}</Alert> : null}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
