"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, CalendarPlus, Flash, Group, UserPlus } from "iconoir-react";
import { getOrganization, LAST_ORG_ID_KEY, type Organization, type Page } from "@/lib/api-client";
import { getOrganizationAnalytics, type OrgAnalyticsSummary } from "@/lib/attendance-client";
import { peekCache, subscribeCache } from "@/lib/client-cache";
import { listOrgEvents, type EventItem } from "@/lib/events-client";
import { CARD_SPRING, REDUCED_FADE } from "@/lib/motion";
import { ActivityAreaChart } from "@/components/charts/activity-area-chart";
import { EventsBarChart } from "@/components/charts/events-bar-chart";
import { EventCalendar } from "@/components/events/event-calendar";
import { OrgOverviewContentSkeleton } from "@/components/layout/org-workspace-skeleton";
import { Alert } from "@/components/ui/alert";
import { RoleBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";

function readCachedOrg(orgId: string): Organization | null {
  const direct = peekCache<Organization>(`/api/v1/organizations/${encodeURIComponent(orgId)}`);
  if (direct) return direct.data;
  const list = peekCache<Organization[] | Page<Organization>>("/api/v1/organizations");
  if (!list) return null;
  const items = Array.isArray(list.data) ? list.data : list.data.items;
  return items.find((o) => o.id === orgId) ?? null;
}

export default function OrgOverviewPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const prefersReducedMotion = useReducedMotion();

  const orgKey = `/api/v1/organizations/${encodeURIComponent(orgId)}`;
  const analyticsKey = `/api/v1/organizations/${encodeURIComponent(orgId)}/analytics`;
  const eventsKey = `/api/v1/organizations/${encodeURIComponent(orgId)}/events?limit=100`;

  const [org, setOrg] = React.useState<Organization | null>(() => readCachedOrg(orgId));
  const [analytics, setAnalytics] = React.useState<OrgAnalyticsSummary | null>(
    () => peekCache<OrgAnalyticsSummary>(analyticsKey)?.data ?? null
  );
  const [analyticsLoading, setAnalyticsLoading] = React.useState(
    () => peekCache<OrgAnalyticsSummary>(analyticsKey) === null
  );
  const [events, setEvents] = React.useState<EventItem[]>(
    () => peekCache<Page<EventItem>>(eventsKey)?.data.items ?? []
  );
  const [eventsLoading, setEventsLoading] = React.useState(
    () => peekCache<Page<EventItem>>(eventsKey) === null
  );
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    try {
      window.sessionStorage.setItem(LAST_ORG_ID_KEY, orgId);
    } catch {
      // Ignore storage access errors.
    }

    const cachedOrg = readCachedOrg(orgId);
    const cachedAnalytics = peekCache<OrgAnalyticsSummary>(analyticsKey);
    const cachedEvents = peekCache<Page<EventItem>>(eventsKey);

    setOrg(cachedOrg);
    setAnalytics(cachedAnalytics?.data ?? null);
    setAnalyticsLoading(cachedAnalytics === null);
    setEvents(cachedEvents?.data.items ?? []);
    setEventsLoading(cachedEvents === null);

    const ctrl = new AbortController();

    const unsubOrg = subscribeCache<Organization>(orgKey, (data) => {
      setOrg(data);
      setError(null);
    });
    const unsubAnalytics = subscribeCache<OrgAnalyticsSummary>(analyticsKey, (data) => {
      setAnalytics(data);
      setAnalyticsLoading(false);
    });
    const unsubEvents = subscribeCache<Page<EventItem>>(eventsKey, (page) => {
      setEvents(page.items);
      setEventsLoading(false);
    });

    getOrganization(orgId, ctrl.signal)
      .then((data) => {
        setOrg(data);
        setError(null);
      })
      .catch((e: unknown) => !ctrl.signal.aborted && setError((e as Error).message));

    getOrganizationAnalytics(orgId, ctrl.signal)
      .then(setAnalytics)
      .catch(() => {
        // Non-organizer roles (e.g. CHECKIN_STAFF) do not have analytics access.
        if (!ctrl.signal.aborted) setAnalytics(null);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setAnalyticsLoading(false);
      });

    listOrgEvents(orgId, { limit: 100 }, ctrl.signal)
      .then((page) => setEvents(page.items))
      .catch(() => {
        if (!ctrl.signal.aborted) setEvents([]);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setEventsLoading(false);
      });

    return () => {
      ctrl.abort();
      unsubOrg();
      unsubAnalytics();
      unsubEvents();
    };
  }, [orgId, orgKey, analyticsKey, eventsKey, attempt]);

  if (error) {
    return (
      <div className="space-y-3">
        <Alert kind="error" title="Could not load organization">
          {error}
        </Alert>
        <Button
          variant="outline"
          onClick={() => {
            setError(null);
            setAttempt((a) => a + 1);
          }}
        >
          Retry
        </Button>
      </div>
    );
  }

  if (!org) {
    return <OrgOverviewContentSkeleton />;
  }

  const checkInRate = analytics?.totals.checkInRate ?? 0;
  const totalCheckIns = analytics?.totals.totalCheckIns ?? 0;
  const totalRegistrations = analytics?.totals.totalRegistrations ?? 0;
  const publishedEvents = analytics?.totals.publishedEvents ?? 0;

  return (
    <div className="space-y-6 pb-10">
      {/* Greeting H1 (font-normal + font-bold split) */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl leading-[1.15] tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[44px] lg:text-[48px]">
            <span className="font-normal">Workspace, </span>
            <span className="font-bold">{org.name}</span>
          </h1>
          {org.role ? <RoleBadge role={org.role} /> : null}
        </div>
        <p className="text-sm text-[var(--ink-muted)]">{org.description || `gather/${org.slug}`}</p>
      </div>

      {/* Spotlight Hero + Asymmetric Vertical Warm-Orange Accent Card */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_308px]">
        <div className="flex flex-col gap-3">
          <motion.section
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            transition={prefersReducedMotion ? REDUCED_FADE : CARD_SPRING}
            className="relative flex min-h-[260px] flex-1 flex-col justify-between gap-4 overflow-hidden rounded-[22px] bg-[var(--spotlight-bg)] px-5 py-[18px] text-[var(--spotlight-ink)]"
          >
            {!prefersReducedMotion ? (
              <motion.div
                aria-hidden="true"
                initial={{ x: "-100%" }}
                animate={{ x: "100%" }}
                transition={{
                  repeat: Infinity,
                  repeatDelay: 2.5,
                  duration: 1.8,
                  ease: "easeInOut",
                }}
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(110deg,transparent_25%,rgba(255,255,255,0.06)_40%,rgba(255,255,255,0.18)_50%,rgba(255,255,255,0.06)_60%,transparent_75%)]"
              />
            ) : null}
            <div className="relative z-10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-semibold tracking-[0.08em] text-[var(--spotlight-ink-muted)] uppercase">
                  Event Operations
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <Link
                    href={`/orgs/${org.id}/events`}
                    className="rounded-[20px] bg-[var(--spotlight-pill-bg)] px-[11px] py-[6px] text-[11px] font-semibold text-[var(--spotlight-ink)] transition-colors hover:bg-[var(--spotlight-pill-hover)]"
                  >
                    All events
                  </Link>
                  <Link
                    href="/events"
                    className="rounded-[20px] bg-[var(--spotlight-pill-bg)] px-[11px] py-[6px] text-[11px] font-semibold text-[var(--spotlight-ink)] transition-colors hover:bg-[var(--spotlight-pill-hover)]"
                  >
                    Public directory
                  </Link>
                </div>
              </div>

              <h2 className="text-2xl leading-[1.2] font-bold tracking-[-0.025em] sm:text-[29px]">
                Publish events, issue QR passes, and track live check-ins.
              </h2>
              <p className="max-w-lg text-sm text-[var(--spotlight-ink-muted)]">
                Create a draft event, configure capacity, assign check-in staff, and monitor
                real-time attendance from one calm workspace.
              </p>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={`/orgs/${org.id}/events/new`}
                className="inline-flex items-center gap-3 rounded-[12px] bg-[var(--surface-elevated)] px-[18px] py-[12px] text-[14px] font-semibold text-[var(--ink-primary)] transition-opacity hover:opacity-90"
              >
                <CalendarPlus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Create event</span>
              </Link>
              <Link
                href={`/orgs/${org.id}/events`}
                className="inline-flex items-center gap-2 rounded-[12px] bg-[var(--spotlight-pill-bg)] px-4 py-[12px] text-[14px] font-semibold text-[var(--spotlight-ink)] transition-colors hover:bg-[var(--spotlight-pill-hover)]"
              >
                <span>Manage events</span>
                <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </motion.section>

          {/* Compact 3-Stat Strip below Hero */}
          <div className="grid grid-cols-3 gap-3 rounded-[22px] bg-[var(--surface-subtle)] px-5 py-3.5">
            <div>
              <span className="block text-[9px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                Published
              </span>
              <span className="font-mono text-xl font-semibold text-[var(--ink-primary)] tabular-nums">
                {analyticsLoading ? "—" : publishedEvents}
              </span>
            </div>
            <div className="border-l border-[var(--border-hairline)] pl-4">
              <span className="block text-[9px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                Registrations
              </span>
              <span className="font-mono text-xl font-semibold text-[var(--ink-primary)] tabular-nums">
                {analyticsLoading ? "—" : totalRegistrations.toLocaleString()}
              </span>
            </div>
            <div className="border-l border-[var(--border-hairline)] pl-4">
              <span className="block text-[9px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                Check-Ins
              </span>
              <span className="font-mono text-xl font-semibold text-[var(--ink-primary)] tabular-nums">
                {analyticsLoading ? "—" : totalCheckIns.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Asymmetric Vertical Warm-Orange Accent Card */}
        <motion.aside
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? REDUCED_FADE : { ...CARD_SPRING, delay: 0.05 }}
          className="relative flex min-h-[340px] flex-col justify-between gap-5 overflow-hidden rounded-[22px] bg-gradient-to-b from-[#ea580c] via-[#f97316] to-[#c2410c] px-5 py-5 text-white"
        >
          {!prefersReducedMotion ? (
            <motion.div
              aria-hidden="true"
              initial={{ x: "-100%" }}
              animate={{ x: "100%" }}
              transition={{
                repeat: Infinity,
                repeatDelay: 3.2,
                duration: 2.0,
                ease: "easeInOut",
              }}
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(110deg,transparent_25%,rgba(255,255,255,0.08)_42%,rgba(255,255,255,0.22)_50%,rgba(255,255,255,0.08)_58%,transparent_75%)]"
            />
          ) : null}

          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-[0.08em] text-white/80 uppercase">
                Check-In Velocity
              </span>
              <Flash className="h-4 w-4 text-white/90" strokeWidth={2} aria-hidden="true" />
            </div>

            <div className="space-y-1">
              <div className="font-mono text-4xl leading-none font-bold tracking-[-0.03em] tabular-nums">
                {analyticsLoading ? "—" : `${checkInRate}%`}
              </div>
              <p className="text-xs text-white/85">
                {analytics
                  ? `${totalCheckIns.toLocaleString()} verified of ${totalRegistrations.toLocaleString()} registered`
                  : "Live check-in conversion across your events"}
              </p>
            </div>

            <div className="rounded-[16px] bg-black/15 p-3.5 backdrop-blur-xs">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
                  <UserPlus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white">Team &amp; Gate Staff</p>
                  <p className="text-[11px] text-white/80">
                    Assign organizers and check-in scanners
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 space-y-2">
            <Link
              href={`/orgs/${org.id}/events/new`}
              className="flex w-full items-center justify-between rounded-[12px] bg-white px-4 py-2.5 text-xs font-semibold text-[#111214] transition-opacity hover:opacity-90"
            >
              <span>Create Event</span>
              <CalendarPlus className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            </Link>
            <Link
              href={`/orgs/${org.id}/members`}
              className={buttonClasses(
                "ghost",
                "sm",
                "w-full justify-between bg-white/15 text-white hover:bg-white/25 hover:text-white"
              )}
            >
              <span className="inline-flex items-center gap-2">
                <Group className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                Manage Team
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </motion.aside>
      </div>

      {/* 2-Column BoardUI Analytics Row */}
      {analyticsLoading || analytics ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ActivityAreaChart data={analytics?.dailySeries ?? []} loading={analyticsLoading} />
          <EventsBarChart events={analytics?.topEvents ?? []} loading={analyticsLoading} />
        </div>
      ) : null}

      {/* Interactive Monthly Event Calendar */}
      <EventCalendar orgId={org.id} events={events} loading={eventsLoading} />
    </div>
  );
}
