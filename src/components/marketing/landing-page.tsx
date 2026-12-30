"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle,
  Group,
  NavArrowDown,
  QrCode,
  ScanQrCode,
  StatsReport,
} from "iconoir-react";
import { EventCard } from "@/components/events/event-card";
import { PublicHeader } from "@/components/layout/public-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { ShineCard } from "@/components/marketing/shine-card";
import { buttonClasses } from "@/components/ui/button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { listPublicEvents, type EventItem } from "@/lib/events-client";
import { CARD_SPRING, HERO_SPRING, REDUCED_FADE, STATE_SPRING, TAB_SPRING } from "@/lib/motion";

type ShowcaseTab = "dashboard" | "ticket" | "scanner";

const SHOWCASE_VIEWS: Record<
  ShowcaseTab,
  {
    label: string;
    caption: string;
    src: string;
    alt: string;
    route: string;
  }
> = {
  dashboard: {
    label: "Live Attendance",
    caption:
      "Real-time SSE check-in counters, searchable attendee roster, CSV export, and per-event staff assignment.",
    src: "/screenshots/dashboard.png",
    alt: "Gather live event attendance dashboard showing registrations, check-in metrics, and attendee list",
    route: "/orgs/[org]/events/[event]",
  },
  ticket: {
    label: "QR Ticket Pass",
    caption:
      "Owner-only AES-256-GCM encrypted QR passes with one-click calendar export (.ics) and printable pass layout.",
    src: "/screenshots/ticket.png",
    alt: "Gather attendee QR ticket pass with active status, event details, and calendar export actions",
    route: "/me/registrations/[id]/ticket",
  },
  scanner: {
    label: "Door Check-In",
    caption:
      "Mobile-first camera QR scanner with manual token fallback and atomic, duplicate-proof check-in verification.",
    src: "/screenshots/scanner.png",
    alt: "Gather mobile-first QR scanner screen with camera view and manual ticket token check-in",
    route: "/orgs/[org]/events/[event]/scanner",
  },
};

export interface LandingPageProps {
  initialEvents?: EventItem[];
}

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Publish & Share Link",
    description:
      "Set event capacity, venue, and schedule inside your organization workspace, then publish a clean public registration page.",
    icon: Calendar,
  },
  {
    step: "02",
    title: "Guests Join & Receive QR Pass",
    description:
      "Attendees claim a spot in seconds and receive an encrypted QR pass with one-click print and .ics calendar export.",
    icon: QrCode,
  },
  {
    step: "03",
    title: "Scan at the Door in Real Time",
    description:
      "Assigned check-in staff verify passes from any mobile camera with manual token fallback and instant live attendance updates.",
    icon: Camera,
  },
] as const;

const FAQ_ITEMS = [
  {
    question: "How many events and attendees can we run on the free tier?",
    answer:
      "You can create organization workspaces, publish multiple events, and enforce exact seat capacities at zero cost. Gather is engineered on serverless PostgreSQL to scale smoothly to 10,000+ registered attendees.",
  },
  {
    question: "How are QR tickets secured and what if a camera struggles to scan?",
    answer:
      "Each pass carries an opaque high-entropy token—never raw IDs or PII—stored as a SHA-256 hash and AES-256-GCM ciphertext, and served with Cache-Control: no-store. In low light, door staff can type or paste the token manually in the scanner.",
  },
  {
    question: "Do guests need to install an app to register and check in?",
    answer:
      "No app download is needed. Guests register from any mobile or desktop browser, access their QR pass right away, print it if preferred, or add the event to their calendar with an .ics file.",
  },
  {
    question: "Can we limit door staff so they only scan a specific event?",
    answer:
      "Yes. Organization Owners and Admins assign Check-In Staff on a per-event basis. Staff can operate the door scanner for their assigned event without accessing organization billing, settings, or other events.",
  },
  {
    question: "How do live attendance counts and CSV exports work?",
    answer:
      "The event dashboard subscribes to a real-time Server-Sent Events (SSE) stream so check-in counters update live across devices. You can export the attendee roster anytime as a formula-safe CSV file.",
  },
] as const;

export function LandingPage({ initialEvents }: LandingPageProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeShowcase, setActiveShowcase] = React.useState<ShowcaseTab>("dashboard");
  const [openFaqIndex, setOpenFaqIndex] = React.useState<number | null>(0);
  const [events, setEvents] = React.useState<EventItem[]>(initialEvents ?? []);
  const [loadingEvents, setLoadingEvents] = React.useState(initialEvents === undefined);
  const [eventsError, setEventsError] = React.useState(false);

  const currentShowcase = SHOWCASE_VIEWS[activeShowcase];

  React.useEffect(() => {
    if (initialEvents !== undefined) {
      return;
    }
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
  }, [initialEvents]);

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

        {/* Authentic Product Showcase (Real App Screenshots) */}
        <section className="py-6 pb-16" aria-label="Inside Gather">
          <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 shadow-[var(--shadow-card)] sm:rounded-[28px] sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl">
                <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                  Inside the Workspace
                </p>
                <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[28px]">
                  Built for the whole event lifecycle
                </h2>
              </div>

              <SegmentedTabs<ShowcaseTab>
                layoutId="landing-showcase-tabs"
                value={activeShowcase}
                onChange={setActiveShowcase}
                items={[
                  {
                    value: "dashboard",
                    label: "Live Attendance",
                    icon: <StatsReport className="h-4 w-4 shrink-0" strokeWidth={1.8} />,
                  },
                  {
                    value: "ticket",
                    label: "QR Pass",
                    icon: <QrCode className="h-4 w-4 shrink-0" strokeWidth={1.8} />,
                  },
                  {
                    value: "scanner",
                    label: "Door Scanner",
                    icon: <ScanQrCode className="h-4 w-4 shrink-0" strokeWidth={1.8} />,
                  },
                ]}
              />
            </div>

            <div className="mt-6 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-2.5 sm:p-3.5">
              <div className="mb-2.5 flex items-center justify-between px-2">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
                </div>
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                  gather.app{currentShowcase.route}
                </span>
                <span className="w-10" aria-hidden="true" />
              </div>

              <div className="overflow-hidden rounded-[14px] border border-[var(--border-hairline)] bg-[var(--surface-canvas)]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeShowcase}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    transition={prefersReducedMotion ? REDUCED_FADE : TAB_SPRING}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={currentShowcase.src}
                      alt={currentShowcase.alt}
                      className="block h-auto w-full object-cover"
                    />
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
              {currentShowcase.caption}
            </p>
          </div>
        </section>

        {/* Asymmetric Features Bento Grid */}
        <section id="features" className="scroll-mt-28 py-8 pb-16" aria-label="Platform features">
          <div className="mb-6 max-w-2xl">
            <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              Architecture &amp; Guarantees
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[28px]">
              Engineered for high-stakes doors
            </h2>
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            {/* Tall Vertical Orange Accent Card */}
            <ShineCard
              variant="orange"
              className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-5 lg:row-span-2"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.08em] text-white/85 uppercase">
                    01 / CAPACITY &amp; GATE
                  </span>
                  <ScanQrCode
                    className="h-5 w-5 text-white/90"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </div>

                <h3 className="text-xl leading-snug font-semibold tracking-[-0.03em] text-white sm:text-2xl">
                  Zero-oversell capacity &amp; sub-second gate check-in
                </h3>

                <p className="text-sm leading-relaxed text-white/90">
                  Atomic PostgreSQL transactions and row locks prevent overbooking during traffic
                  spikes, while unique ticket check-in constraints block duplicate door entries.
                </p>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-2.5 border-t border-white/20 pt-5">
                <div className="rounded-[14px] border border-white/15 bg-black/15 px-3 py-2.5">
                  <p className="font-mono text-base font-semibold tracking-tight text-white tabular-nums sm:text-lg">
                    &lt;150ms
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-white/80">scan verify</p>
                </div>
                <div className="rounded-[14px] border border-white/15 bg-black/15 px-3 py-2.5">
                  <p className="font-mono text-base font-semibold tracking-tight text-white tabular-nums sm:text-lg">
                    100%
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-white/80">atomic locks</p>
                </div>
                <div className="rounded-[14px] border border-white/15 bg-black/15 px-3 py-2.5">
                  <p className="font-mono text-base font-semibold tracking-tight text-white tabular-nums sm:text-lg">
                    0
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-white/80">double-entries</p>
                </div>
              </div>
            </ShineCard>

            {/* Top Wide Card */}
            <ShineCard variant="elevated" className="p-6 sm:p-7 lg:col-span-7">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                  02 / CRYPTOGRAPHY
                </span>
                <QrCode
                  className="h-5 w-5 text-[var(--ink-secondary)]"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              </div>
              <h3 className="mt-3 text-lg font-semibold tracking-[-0.02em] text-[var(--ink-primary)] sm:text-xl">
                Cryptographic QR Passes
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                Every ticket uses an opaque high-entropy token—SHA-256 hashed for lookup and
                AES-256-GCM encrypted at rest—with{" "}
                <span className="font-mono text-xs text-[var(--ink-primary)]">
                  Cache-Control: no-store
                </span>
                , instant print layout, and one-click{" "}
                <span className="font-mono text-xs text-[var(--ink-primary)]">.ics</span> export.
              </p>
            </ShineCard>

            {/* Bottom 2-Column Split */}
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              <ShineCard variant="subtle" className="p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                    03 / TENANCY &amp; RBAC
                  </span>
                  <Group
                    className="h-5 w-5 text-[var(--ink-secondary)]"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </div>
                <h3 className="mt-3 text-lg font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                  Multi-Tenant RBAC
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Server-verified isolation for Owners, Admins, Organizers, and per-event Check-In
                  Staff assignments.
                </p>
              </ShineCard>

              <ShineCard variant="indigo" className="p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] font-medium tracking-[0.08em] text-indigo-200/80 uppercase">
                    04 / TELEMETRY &amp; EXPORT
                  </span>
                  <StatsReport
                    className="h-5 w-5 text-indigo-200"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </div>
                <h3 className="mt-3 text-lg font-semibold tracking-[-0.02em] text-white">
                  Live SSE &amp; CSV Export
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-indigo-100/85">
                  Real-time SSE attendance streams across door devices paired with formula-safe CSV
                  roster exports.
                </p>
              </ShineCard>
            </div>
          </div>
        </section>

        {/* How It Works (01 -> 02 -> 03) */}
        <section id="workflow" className="scroll-mt-28 py-8 pb-16" aria-label="How it works">
          <div className="mb-6 max-w-2xl">
            <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              Workflow
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[28px]">
              Three steps from publish to open doors
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <ShineCard key={item.step} variant="subtle" className="p-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-xs font-semibold tracking-[0.08em] text-[var(--ink-muted)]">
                      {item.step}
                    </span>
                    <Icon
                      className="h-5 w-5 text-[var(--ink-secondary)]"
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-4 text-base font-semibold tracking-[-0.02em] text-[var(--ink-primary)] sm:text-lg">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {item.description}
                  </p>
                </ShineCard>
              );
            })}
          </div>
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

        {/* Interactive FAQ Accordion */}
        <section
          id="faq"
          className="scroll-mt-28 py-8 pb-16"
          aria-label="Frequently asked questions"
        >
          <div className="mb-6 max-w-2xl">
            <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              FAQ
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[28px]">
              Common questions
            </h2>
          </div>

          <div className="divide-y divide-[var(--border-hairline)] rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] shadow-[var(--shadow-card)]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const panelId = `faq-panel-${idx}`;
              const buttonId = `faq-button-${idx}`;
              return (
                <div key={item.question} className="px-5 sm:px-7">
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left"
                  >
                    <span className="text-sm font-semibold tracking-[-0.015em] text-[var(--ink-primary)] sm:text-base">
                      {item.question}
                    </span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={prefersReducedMotion ? REDUCED_FADE : STATE_SPRING}
                      className="shrink-0 text-[var(--ink-muted)]"
                    >
                      <NavArrowDown className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    </motion.span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen ? (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        animate={
                          prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: "auto" }
                        }
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={prefersReducedMotion ? REDUCED_FADE : STATE_SPRING}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                          {item.answer}
                        </p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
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
