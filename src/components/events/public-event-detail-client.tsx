"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CalendarPlus,
  Clock,
  Copy,
  Group,
  MapPin,
  QrCode,
} from "iconoir-react";
import { toast } from "sonner";
import { EventStatusBadge } from "@/components/events/event-status-badge";
import { GuestRegisterModal } from "@/components/events/guest-register-modal";
import { TimezoneDate } from "@/components/events/timezone-date";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme/theme-provider";
import { SoundToggle } from "@/components/sound/sound-provider";
import { ApiError, getMe } from "@/lib/api-client";
import { getEvent, type EventItem } from "@/lib/events-client";
import { downloadEventIcs } from "@/lib/ics";
import {
  registerForEvent,
  type GuestRegistrationResult,
  type RegisterForEventResult,
} from "@/lib/tickets-client";

export interface PublicEventDetailClientProps {
  eventId: string;
  initialEvent?: EventItem | null;
}

export function PublicEventDetailClient({
  eventId,
  initialEvent = null,
}: PublicEventDetailClientProps) {
  const [event, setEvent] = React.useState<EventItem | null>(initialEvent);
  const [loading, setLoading] = React.useState(!initialEvent);
  const [error, setError] = React.useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = React.useState<boolean | null>(null);

  const [submitting, setSubmitting] = React.useState(false);
  const [regResult, setRegResult] = React.useState<RegisterForEventResult | null>(null);
  const [guestRegResult, setGuestRegResult] = React.useState<GuestRegistrationResult | null>(null);
  const [guestModalOpen, setGuestModalOpen] = React.useState(false);
  const [alreadyRegistered, setAlreadyRegistered] = React.useState(false);
  const [regError, setRegError] = React.useState<string | null>(null);
  const [coverError, setCoverError] = React.useState(false);

  React.useEffect(() => {
    setCoverError(false);
  }, [event?.coverImageUrl]);

  React.useEffect(() => {
    const ctrl = new AbortController();
    getMe(ctrl.signal)
      .then(() => {
        if (!ctrl.signal.aborted) setIsAuthenticated(true);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setIsAuthenticated(false);
      });
    return () => ctrl.abort();
  }, []);

  React.useEffect(() => {
    if (initialEvent) {
      return;
    }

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
  }, [eventId, initialEvent]);

  const remaining = event
    ? (event.remainingSlots ??
      (event.registeredCount !== undefined
        ? Math.max(0, event.capacity - event.registeredCount)
        : event.capacity))
    : 0;

  const isCancelled = event?.status === "CANCELED";
  const isFull = remaining <= 0;
  const canRegister = Boolean(
    event &&
    event.status === "PUBLISHED" &&
    !isFull &&
    !regResult &&
    !guestRegResult &&
    !alreadyRegistered
  );

  async function handleRegister() {
    if (!event || submitting) return;

    if (isAuthenticated === false) {
      setGuestModalOpen(true);
      return;
    }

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
      toast.success("You're registered! Your QR ticket has been issued.");
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setIsAuthenticated(false);
          setGuestModalOpen(true);
          return;
        }
        if (err.code === "ALREADY_REGISTERED") {
          setAlreadyRegistered(true);
          toast.error("You are already registered for this event.");
          return;
        }
        if (err.code === "EVENT_FULL") {
          const message = "This event has reached full capacity.";
          setRegError(message);
          toast.error(message);
          setEvent((prev) => (prev ? { ...prev, remainingSlots: 0 } : prev));
          return;
        }
        setRegError(err.message);
        toast.error(err.message);
      } else {
        const message = "Unable to complete registration. Please try again.";
        setRegError(message);
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleAddToCalendar() {
    if (!event) return;
    downloadEventIcs({
      id: event.id,
      title: event.title,
      description: event.description,
      venueName: event.venueName,
      venueAddress: event.venueAddress,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      url: typeof window !== "undefined" ? window.location.href : undefined,
    });
  }

  async function handleCopyLink() {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Event link copied.");
    } catch {
      toast.error("Unable to copy event link.");
    }
  }

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <header className="glass-surface sticky top-0 z-30 border-b border-[var(--border-hairline)]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            <span>All events</span>
          </Link>
          <div className="flex items-center gap-2.5 text-xs">
            <ThemeToggle />
            <SoundToggle />
            <Link
              href="/me/registrations"
              className="rounded-full px-3 py-1.5 font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              My Tickets
            </Link>
            <Link href="/" className="flex items-center gap-2 font-bold text-[var(--ink-primary)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/gather_icon.png"
                alt="Gather"
                width={20}
                height={20}
                className="h-5 w-5 rounded-[5px] object-cover"
              />
              <span className="hidden sm:inline">Gather</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 pb-16 sm:px-6">
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-48 w-full rounded-[22px]" />
          </div>
        ) : error || !event ? (
          <Alert kind="error">{error ?? "Event not found"}</Alert>
        ) : (
          <>
            {event.coverImageUrl && !coverError ? (
              <div className="mb-6 overflow-hidden rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={event.coverImageUrl}
                  alt={`${event.title} cover banner`}
                  onError={() => setCoverError(true)}
                  className="max-h-80 w-full object-cover"
                />
              </div>
            ) : null}
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <div>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <EventStatusBadge status={event.status} />
                    {event.organization?.name ? (
                      <span className="text-xs font-semibold text-[var(--accent-ink)]">
                        Hosted by {event.organization.name}
                      </span>
                    ) : null}
                  </div>
                  <h1 className="text-3xl font-bold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[38px]">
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
                      <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--ink-secondary)]">
                        {event.description}
                      </p>
                    ) : (
                      <p className="text-sm text-[var(--ink-muted)]">No description provided.</p>
                    )}
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-4">
                <Card>
                  <CardContent className="space-y-4 pt-6">
                    <div className="space-y-3.5 text-sm text-[var(--ink-secondary)]">
                      <div className="flex items-start gap-2.5">
                        <Calendar
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)]"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                        <div>
                          <p className="text-xs font-semibold text-[var(--ink-primary)]">Starts</p>
                          <TimezoneDate
                            iso={event.startsAt}
                            className="text-xs text-[var(--ink-muted)]"
                          />
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <Clock
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)]"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                        <div>
                          <p className="text-xs font-semibold text-[var(--ink-primary)]">Ends</p>
                          <TimezoneDate
                            iso={event.endsAt}
                            className="text-xs text-[var(--ink-muted)]"
                          />
                        </div>
                      </div>

                      {event.venueName || event.venueAddress ? (
                        <div className="flex items-start gap-2.5">
                          <MapPin
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)]"
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                          <div>
                            <p className="text-xs font-semibold text-[var(--ink-primary)]">
                              {event.venueName ?? "Venue"}
                            </p>
                            {event.venueAddress ? (
                              <p className="text-xs text-[var(--ink-muted)]">
                                {event.venueAddress}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      ) : null}

                      <div className="flex items-start gap-2.5">
                        <Group
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-muted)]"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                        <div>
                          <p className="text-xs font-semibold text-[var(--ink-primary)]">
                            Capacity
                          </p>
                          <p className="font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                            {remaining} / {event.capacity} spots remaining
                          </p>
                        </div>
                      </div>

                      {event.registrationOpensAt || event.registrationClosesAt ? (
                        <div className="border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--ink-muted)]">
                          <p className="font-semibold text-[var(--ink-secondary)]">
                            Registration window
                          </p>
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
                          <QrCode
                            className="h-4 w-4 shrink-0"
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                          <span>View QR Ticket</span>
                          <ArrowRight
                            className="h-4 w-4 shrink-0"
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                        </Link>
                      </div>
                    ) : guestRegResult ? (
                      <div className="space-y-3">
                        <Alert kind="success" title="You're registered!">
                          Your instant QR pass has been issued.
                        </Alert>
                        <Button
                          type="button"
                          className="w-full"
                          onClick={() => setGuestModalOpen(true)}
                        >
                          <QrCode
                            className="h-4 w-4 shrink-0"
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                          <span>View QR Pass</span>
                        </Button>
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
                          <QrCode
                            className="h-4 w-4 shrink-0"
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                          <span>View My Registrations</span>
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <Button
                          className="w-full"
                          loading={submitting}
                          disabled={!canRegister}
                          onClick={handleRegister}
                        >
                          <QrCode
                            className="h-4 w-4 shrink-0"
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                          <span>
                            {isCancelled
                              ? "Event Cancelled"
                              : isFull
                                ? "Sold Out"
                                : isAuthenticated
                                  ? "Register for Event"
                                  : "Join Event"}
                          </span>
                        </Button>
                        {isAuthenticated === false && canRegister ? (
                          <p className="text-center text-xs text-[var(--ink-muted)]">
                            <Link
                              href={`/login?next=${encodeURIComponent(`/events/${event.id}`)}`}
                              className="font-medium text-[var(--accent-ink)] hover:underline"
                            >
                              Sign in to register with your account
                            </Link>
                          </p>
                        ) : null}
                      </div>
                    )}

                    {regError ? <Alert kind="error">{regError}</Alert> : null}

                    <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddToCalendar}
                      >
                        <CalendarPlus
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                        <span>Add to Calendar</span>
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={handleCopyLink}>
                        <Copy className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                        <span>Copy link</span>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        )}
      </main>

      {event ? (
        <GuestRegisterModal
          open={guestModalOpen}
          onClose={() => setGuestModalOpen(false)}
          event={event}
          initialResult={guestRegResult}
          onSuccess={(result) => {
            setGuestRegResult(result);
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
          }}
        />
      ) : null}
    </div>
  );
}
