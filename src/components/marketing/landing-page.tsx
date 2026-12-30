"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Calendar, CheckCircle } from "iconoir-react";
import { EventCard } from "@/components/events/event-card";
import { PublicHeader } from "@/components/layout/public-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { listPublicEvents, type EventItem } from "@/lib/events-client";
import { CARD_SPRING, HERO_SPRING, REDUCED_FADE } from "@/lib/motion";

export function LandingPage() {
  const prefersReducedMotion = useReducedMotion();
  const [events, setEvents] = React.useState<EventItem[]>([]);
  const [loadingEvents, setLoadingEvents] = React.useState(true);
  const [eventsError, setEventsError] = React.useState(false);

  React.useEffect(() => {
    const ctrl = new AbortController();
    listPublicEvents({ upcoming: true, limit: 6 }, ctrl.signal)
      .then((page) => {
        setEvents(page.items);
        setEventsError(false);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          setEventsError(true);
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) {
          setLoadingEvents(false);
        }
      });
    return () => ctrl.abort();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      <PublicHeader showScrollProgress />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6">
        {/* Editorial Hero Stage */}
        <section className="grid min-h-[74svh] items-center gap-10 pt-10 pb-14 sm:pt-16 sm:pb-20 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            transition={prefersReducedMotion ? REDUCED_FADE : HERO_SPRING}
            className="space-y-6"
          >
            <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              Event Operations &amp; QR Ticketing
            </p>

            <h1 className="text-[2.35rem] leading-[1.05] font-semibold tracking-[-0.04em] text-[var(--ink-primary)] sm:text-6xl lg:text-[4.25rem]">
              Run events. Issue tickets. Check people in.
            </h1>

            <p className="max-w-xl text-base leading-relaxed font-medium text-[var(--ink-secondary)] sm:text-lg">
              Gather is multi-organization event management with encrypted QR ticketing and live
              attendance, built for teams that run more than one room.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/signup"
                className={buttonClasses(
                  "primary",
                  "lg",
                  "h-12 rounded-full px-7 text-sm sm:h-13 sm:text-base"
                )}
              >
                <span>Get started free</span>
                <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              </Link>
              <Link
                href="/events"
                className={buttonClasses("outline", "lg", "h-12 rounded-full px-6 text-sm sm:h-13")}
              >
                Browse events
              </Link>
            </div>
          </motion.div>

          {/* Nested Elevated Preview Stage */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            transition={prefersReducedMotion ? REDUCED_FADE : HERO_SPRING}
            className="rounded-[28px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4 sm:p-5"
          >
            <div className="rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                  Live Check-In Stream
                </span>
                <span className="font-mono text-[11px] font-medium text-[var(--status-positive)]">
                  Verified
                </span>
              </div>

              <div className="mt-4 space-y-3">
                <div className="rounded-[18px] bg-[var(--spotlight-bg)] p-4 text-[var(--spotlight-ink)]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--spotlight-ink-muted)]">
                      Gather Design Summit
                    </span>
                    <Calendar
                      className="h-4 w-4 text-[var(--spotlight-ink-muted)]"
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums">
                    342{" "}
                    <span className="text-sm font-normal text-[var(--spotlight-ink-muted)]">
                      / 400
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--spotlight-ink-muted)]">
                    85.5% checked in · 0 duplicate scans
                  </p>
                </div>

                <div className="flex items-center justify-between rounded-[16px] bg-[var(--surface-subtle)] px-3.5 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--status-positive-soft)] text-[var(--status-positive)]">
                      <CheckCircle className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[var(--ink-primary)]">
                        Opaque QR Pass
                      </p>
                      <p className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                        AES-256-GCM · no-store
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[var(--status-positive)] tabular-nums">
                    +1
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Live Upcoming Public Events */}
        <section className="py-6 pb-16" aria-label="Upcoming events">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                Public Directory
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[28px]">
                Upcoming events
              </h2>
            </div>

            <Link
              href="/events"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
            >
              <span>View all events</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>

          {loadingEvents ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="rounded-[22px] bg-[var(--surface-subtle)] p-2">
                  <div className="space-y-4 rounded-[18px] bg-[var(--surface-elevated)] px-5 py-[18px]">
                    <div className="space-y-2">
                      <Skeleton className="h-5 w-3/4 rounded-md" />
                      <Skeleton className="h-3.5 w-1/3 rounded-md" />
                      <Skeleton className="h-8 w-full rounded-md" />
                    </div>
                    <div className="space-y-2 border-t border-[var(--border-hairline)] pt-3">
                      <Skeleton className="h-3.5 w-2/3 rounded-md" />
                      <Skeleton className="h-3.5 w-1/2 rounded-md" />
                      <Skeleton className="h-3.5 w-1/3 rounded-md" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : eventsError || events.length === 0 ? (
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              transition={prefersReducedMotion ? REDUCED_FADE : CARD_SPRING}
              className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-6 py-12 text-center shadow-[var(--shadow-card)]"
            >
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--ink-muted)]">
                <Calendar className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                No upcoming public events yet
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--ink-muted)]">
                Published events from Gather workspaces appear here automatically. Create a
                workspace to host the first event or explore the directory.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/signup"
                  className={buttonClasses("primary", "sm", "rounded-full px-5")}
                >
                  Host an event
                </Link>
                <Link
                  href="/events"
                  className={buttonClasses("outline", "sm", "rounded-full px-5")}
                >
                  Explore directory
                </Link>
              </div>
            </motion.div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((ev) => (
                <EventCard key={ev.id} event={ev} href={`/events/${ev.id}`} />
              ))}
            </div>
          )}
        </section>

        {/* Editorial Closing CTA Band */}
        <section className="pb-20" aria-label="Get started">
          <div className="rounded-[24px] bg-[var(--spotlight-bg)] px-6 py-10 text-[var(--spotlight-ink)] sm:rounded-[28px] sm:px-10 sm:py-12">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-xl space-y-2">
                <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                  Ready to open the doors?
                </h2>
                <p className="text-sm leading-relaxed text-[var(--spotlight-ink-muted)] sm:text-base">
                  Create an organization workspace, publish your event, and check attendees in with
                  zero friction.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/signup"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--surface-elevated)] px-6 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
                >
                  <span>Get started free</span>
                  <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                </Link>
                <Link
                  href="/events"
                  className="inline-flex h-11 items-center justify-center rounded-full bg-[var(--spotlight-pill-bg)] px-6 text-sm font-semibold text-[var(--spotlight-ink)] transition-colors hover:bg-[var(--spotlight-pill-hover)]"
                >
                  Browse events
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
