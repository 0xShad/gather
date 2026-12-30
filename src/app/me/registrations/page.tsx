"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Calendar, MapPin, Ticket } from "lucide-react";
import { TimezoneDate } from "@/components/events/timezone-date";
import { TicketStatusBadge } from "@/components/tickets/qr-code-card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { listMyRegistrations, type MyRegistrationItem } from "@/lib/tickets-client";
import { AuthGate, useUser } from "@/lib/use-auth";

function RegistrationsContent() {
  const user = useUser();
  const [items, setItems] = React.useState<MyRegistrationItem[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadInitial = React.useCallback((signal?: AbortSignal) => {
    setLoading(true);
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
    loadInitial(ctrl.signal);
    return () => ctrl.abort();
  }, [loadInitial]);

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

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-bold text-indigo-700">
            Gather
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/events" className="font-medium text-slate-600 hover:text-slate-900">
              Browse Events
            </Link>
            {user?.email ? (
              <span className="hidden text-slate-500 sm:inline">{user.email}</span>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Registrations</h1>
            <p className="mt-1 text-sm text-slate-600">
              View your registered events and open your QR ticket for check-in.
            </p>
          </div>
          <Link href="/events" className={buttonClasses("outline", "sm")}>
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
          <div className="space-y-4">
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Ticket className="h-8 w-8" aria-hidden="true" />}
            title="No registrations yet"
            description="When you register for an event, your confirmation and QR ticket will appear here."
            action={
              <Link href="/events" className={buttonClasses("primary", "md")}>
                Browse upcoming events
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <Card key={item.id} className="transition-shadow hover:shadow-sm">
                <CardContent className="flex flex-col justify-between gap-4 pt-6 sm:flex-row sm:items-center">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={item.status === "REGISTERED" ? "emerald" : "red"}>
                        {item.status}
                      </Badge>
                      {item.ticket ? <TicketStatusBadge status={item.ticket.status} /> : null}
                      <span className="text-xs font-medium text-indigo-700">
                        {item.event.organization.name}
                      </span>
                    </div>

                    <h2 className="text-lg font-semibold text-slate-900">
                      <Link href={`/events/${item.event.id}`} className="hover:underline">
                        {item.event.title}
                      </Link>
                    </h2>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        <TimezoneDate iso={item.event.startsAt} />
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        {item.event.venueName}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {item.ticket ? (
                      <Link
                        href={`/me/registrations/${item.id}/ticket`}
                        className={buttonClasses("primary", "md", "w-full sm:w-auto")}
                      >
                        <Ticket className="h-4 w-4" aria-hidden="true" />
                        View QR Ticket
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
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
