"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Calendar, MapPin, QrCode, WarningTriangle } from "iconoir-react";
import { toast } from "sonner";
import { TimezoneDate } from "@/components/events/timezone-date";
import { TicketStatusBadge } from "@/components/tickets/qr-code-card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme/theme-provider";
import { SoundToggle } from "@/components/sound/sound-provider";
import type { Page } from "@/lib/api-client";
import { peekCache, subscribeCache } from "@/lib/client-cache";
import {
  cancelRegistration,
  listMyRegistrations,
  type MyRegistrationItem,
} from "@/lib/tickets-client";
import { AuthGate, useUser } from "@/lib/use-auth";

const REGISTRATIONS_KEY = "/api/v1/me/registrations?limit=25";

function RegistrationsContent() {
  const user = useUser();
  const initialPage = React.useMemo(
    () => peekCache<Page<MyRegistrationItem>>(REGISTRATIONS_KEY)?.data ?? null,
    []
  );
  const [items, setItems] = React.useState<MyRegistrationItem[]>(initialPage?.items ?? []);
  const [nextCursor, setNextCursor] = React.useState<string | null>(
    initialPage?.nextCursor ?? null
  );
  const [loading, setLoading] = React.useState(initialPage === null);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = React.useState<MyRegistrationItem | null>(null);
  const [canceling, setCanceling] = React.useState(false);
  const [cancelError, setCancelError] = React.useState<string | null>(null);

  const loadInitial = React.useCallback((signal?: AbortSignal, showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError(null);
    listMyRegistrations({ limit: 25 }, signal)
      .then((page) => {
        setItems(page.items);
        setNextCursor(page.nextCursor);
      })
      .catch((err: unknown) => {
        if (!signal?.aborted) {
          setError((err as Error).message || "Failed to load registrations.");
        }
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  }, []);

  React.useEffect(() => {
    const ctrl = new AbortController();
    const unsub = subscribeCache<Page<MyRegistrationItem>>(REGISTRATIONS_KEY, (page) => {
      setItems(page.items);
      setNextCursor(page.nextCursor);
      setError(null);
      setLoading(false);
    });
    loadInitial(ctrl.signal, initialPage === null);
    return () => {
      ctrl.abort();
      unsub();
    };
  }, [loadInitial, initialPage]);

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await listMyRegistrations({ cursor: nextCursor, limit: 25 });
      setItems((prev) => [...prev, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (err: unknown) {
      setError((err as Error).message || "Failed to load more registrations.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setCanceling(true);
    setCancelError(null);
    try {
      const result = await cancelRegistration(cancelTarget.id);
      setItems((prev) =>
        prev.map((item) =>
          item.id === cancelTarget.id
            ? {
                ...item,
                status: result.registration.status,
                ticket:
                  item.ticket && result.ticket
                    ? { ...item.ticket, status: result.ticket.status }
                    : item.ticket,
              }
            : item
        )
      );
      setCancelTarget(null);
      toast.success("Registration canceled.");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to cancel registration.";
      setCancelError(message);
      toast.error(message);
    } finally {
      setCanceling(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <header className="glass-surface sticky top-0 z-30 border-b border-[var(--border-hairline)]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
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
          <div className="flex items-center gap-2.5 text-xs">
            <ThemeToggle />
            <SoundToggle />
            <Link
              href="/events"
              className="rounded-full px-3 py-1.5 font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              Browse Events
            </Link>
            {user?.email ? (
              <span className="hidden text-[var(--ink-muted)] sm:inline">{user.email}</span>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 pb-16 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              Attendee Passes
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[38px]">
              My Registrations
            </h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              View your registered events and open your QR ticket for check-in.
            </p>
          </div>
          <Link href="/events" className={buttonClasses("outline", "sm", "rounded-full")}>
            Explore events
          </Link>
        </div>

        {error ? (
          <Alert kind="error" className="mb-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{error}</span>
              <Button size="sm" variant="outline" onClick={() => loadInitial()}>
                Retry
              </Button>
            </div>
          </Alert>
        ) : null}

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-32 w-full rounded-[22px]" />
            <Skeleton className="h-32 w-full rounded-[22px]" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<QrCode className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />}
            title="No registrations yet"
            description="When you register for an event, your confirmation and QR ticket will appear here."
            action={
              <Link href="/events" className={buttonClasses("primary", "md")}>
                Browse upcoming events
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-[22px] bg-[var(--surface-subtle)] p-2 transition-colors hover:bg-[var(--surface-muted)]"
              >
                <div className="flex flex-col justify-between gap-4 rounded-[18px] bg-[var(--surface-elevated)] px-5 py-[18px] sm:flex-row sm:items-center">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <Badge tone={item.status === "REGISTERED" ? "positive" : "danger"} dot>
                        {item.status}
                      </Badge>
                      {item.ticket ? <TicketStatusBadge status={item.ticket.status} /> : null}
                      <span className="text-[11px] font-semibold text-[var(--accent-ink)]">
                        {item.event.organization.name}
                      </span>
                    </div>

                    <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                      <Link href={`/events/${item.event.id}`} className="hover:underline">
                        {item.event.title}
                      </Link>
                    </h2>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar
                          className="h-3.5 w-3.5 shrink-0"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                        <TimezoneDate iso={item.event.startsAt} />
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin
                          className="h-3.5 w-3.5 shrink-0"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                        {item.event.venueName}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {item.status === "REGISTERED" && item.ticket?.status !== "USED" ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setCancelError(null);
                          setCancelTarget(item);
                        }}
                        className="text-[var(--status-danger)] hover:bg-[var(--status-danger)]/10"
                      >
                        Cancel
                      </Button>
                    ) : null}
                    {item.ticket ? (
                      <Link
                        href={`/me/registrations/${item.id}/ticket`}
                        className={buttonClasses("primary", "md", "w-full sm:w-auto")}
                      >
                        <QrCode className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                        <span>View QR Ticket</span>
                        <ArrowRight
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}

            {nextCursor ? (
              <div className="flex justify-center pt-2">
                <Button variant="outline" loading={loadingMore} onClick={handleLoadMore}>
                  Load more registrations
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </main>

      <Dialog
        open={cancelTarget !== null}
        onClose={() => {
          if (!canceling) {
            setCancelTarget(null);
            setCancelError(null);
          }
        }}
        title="Cancel registration?"
        description={
          cancelTarget
            ? `Cancel your registration for ${cancelTarget.event.title}? Your QR ticket will be revoked immediately.`
            : undefined
        }
        icon={
          <WarningTriangle
            className="h-5 w-5 text-[var(--status-danger)]"
            strokeWidth={1.8}
            aria-hidden="true"
          />
        }
      >
        {cancelError ? (
          <p className="mb-3 text-xs font-medium text-[var(--status-danger)]">{cancelError}</p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={canceling}
            onClick={() => {
              setCancelTarget(null);
              setCancelError(null);
            }}
          >
            Keep Registration
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            loading={canceling}
            onClick={() => void handleConfirmCancel()}
          >
            Cancel Registration
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

export default function MyRegistrationsPage() {
  return (
    <AuthGate>
      <RegistrationsContent />
    </AuthGate>
  );
}
