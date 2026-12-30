"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, CalendarPlus, Group, UserPlus } from "iconoir-react";
import { getOrganization, type Organization } from "@/lib/api-client";
import { CARD_SPRING, REDUCED_FADE } from "@/lib/motion";
import { Alert } from "@/components/ui/alert";
import { RoleBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function OrgOverviewPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const prefersReducedMotion = useReducedMotion();
  const [org, setOrg] = React.useState<Organization | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    const ctrl = new AbortController();
    getOrganization(orgId, ctrl.signal)
      .then(setOrg)
      .catch((e: unknown) => !ctrl.signal.aborted && setError((e as Error).message));
    return () => ctrl.abort();
  }, [orgId, attempt]);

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
    return (
      <div aria-busy="true" aria-label="Loading organization" className="space-y-5">
        <Skeleton className="h-12 w-1/2" />
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_308px]">
          <Skeleton className="h-[280px] rounded-[22px]" />
          <Skeleton className="h-[280px] rounded-[22px]" />
        </div>
      </div>
    );
  }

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

      {/* Spotlight Hero + Companion Card Row (Section 10.1) */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_308px]">
        <motion.section
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? REDUCED_FADE : CARD_SPRING}
          className="relative flex min-h-[280px] flex-col justify-between gap-4 overflow-hidden rounded-[22px] bg-[var(--spotlight-bg)] px-5 py-[18px] text-[var(--spotlight-ink)]"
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
              Create a draft event, configure capacity, assign check-in staff, and monitor real-time
              attendance from one calm workspace.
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

        {/* Right Companion Card (308px) */}
        <motion.aside
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? REDUCED_FADE : { ...CARD_SPRING, delay: 0.05 }}
          className="flex flex-col justify-between gap-4 rounded-[22px] bg-[var(--surface-subtle)] px-5 py-[18px]"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                Team &amp; Roles
              </span>
              <Group
                className="h-4 w-4 text-[var(--ink-muted)]"
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </div>

            <div className="rounded-[20px] bg-[var(--surface-elevated)] px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                  <UserPlus className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[var(--ink-primary)]">
                    Invite your team
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Organizers, admins, and check-in staff
                  </p>
                </div>
              </div>
            </div>
          </div>

          <Link
            href={`/orgs/${org.id}/members`}
            className={buttonClasses("primary", "md", "w-full justify-between")}
          >
            <span>Manage members</span>
            <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          </Link>
        </motion.aside>
      </div>
    </div>
  );
}
