"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "motion/react";
import { ArrowRight, Calendar, CheckCircle, Group, QrCode, ShieldCheck } from "iconoir-react";
import { ThemeToggle } from "@/components/theme/theme-provider";
import { SoundToggle } from "@/components/sound/sound-provider";
import { buttonClasses } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CARD_SPRING, HERO_SPRING, ISLAND_SPRING, REDUCED_FADE } from "@/lib/motion";
import { cn } from "@/lib/utils";

const features = [
  {
    icon: Group,
    categoryVar: "--category-1",
    softVar: "--category-1-soft",
    title: "Multi-organization teams",
    text: "Invite organizers and check-in staff with scoped roles and instant workspace switching.",
  },
  {
    icon: QrCode,
    categoryVar: "--category-2",
    softVar: "--category-2-soft",
    title: "Secure QR ticketing",
    text: "Opaque, AES-256-GCM encrypted tokens with atomic, duplicate-proof check-in verification.",
  },
  {
    icon: ShieldCheck,
    categoryVar: "--category-3",
    softVar: "--category-3-soft",
    title: "Built for real scale",
    text: "Capacity and attendance enforced in PostgreSQL transactions, never in the browser.",
  },
];

export function LandingPage() {
  const prefersReducedMotion = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 240, damping: 32, restDelta: 0.001 });
  const [scrolled, setScrolled] = React.useState(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    setScrolled(latest > 36);
  });

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      {/* Scroll Progress Bar */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX }}
        className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-[var(--accent-primary)]"
      />

      {/* Floating Dynamic-Island Glass Navbar */}
      <header className="sticky top-4 z-40 flex h-20 items-start justify-center px-4 pt-3">
        <motion.div
          layout
          transition={prefersReducedMotion ? REDUCED_FADE : ISLAND_SPRING}
          className={cn(
            "glass-surface flex items-center justify-between rounded-full border border-[var(--border-hairline)] transition-all",
            scrolled
              ? "gap-3 px-3 py-1.5 shadow-[var(--shadow-island-scrolled)] md:gap-4 md:px-3.5"
              : "gap-4 px-3.5 py-2 shadow-[var(--shadow-island)] md:gap-6 md:px-4.5"
          )}
        >
          <Link href="/" className="flex items-center gap-2.5 pl-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/gather_icon.png"
              alt="Gather"
              width={24}
              height={24}
              className="h-6 w-6 rounded-[6px] object-cover"
            />
            <span className="text-[15px] font-semibold tracking-[-0.03em] text-[var(--ink-primary)]">
              Gather
            </span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
            <Link
              href="/events"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              Browse events
            </Link>
            <Link
              href="/orgs"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              Dashboard
            </Link>
          </nav>

          <div className="flex items-center gap-1.5">
            <ThemeToggle className="h-8 w-8" />
            <SoundToggle className="h-8 w-8" />
            <Link
              href="/login"
              className="hidden rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] sm:inline-flex"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className={buttonClasses("primary", "sm", "h-8 rounded-full px-4 text-xs")}
            >
              Get started
            </Link>
          </div>
        </motion.div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        {/* Editorial Hero Stage */}
        <section className="grid min-h-[78svh] items-center gap-10 pt-10 pb-16 sm:pt-16 sm:pb-24 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            transition={prefersReducedMotion ? REDUCED_FADE : HERO_SPRING}
            className="space-y-6"
          >
            <Badge tone="info" dot className="px-3 py-1 text-xs">
              Editorial Event Operations &amp; QR Ticketing
            </Badge>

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
                <Badge tone="positive" dot>
                  Verified
                </Badge>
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

        {/* Feature Showcase */}
        <section className="scroll-mt-24 py-6 pb-20" aria-label="Features">
          <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 shadow-[var(--shadow-card)] sm:rounded-[28px] sm:p-10">
            <div className="mb-8 max-w-xl">
              <p className="text-[10px] font-semibold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                Architecture &amp; Craft
              </p>
              <h2 className="mt-1.5 text-[21px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)] sm:text-[23px]">
                Designed for calm operations under pressure
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {features.map(({ icon: Icon, categoryVar, softVar, title, text }, idx) => (
                <motion.div
                  key={title}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                  whileInView={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={
                    prefersReducedMotion ? REDUCED_FADE : { ...CARD_SPRING, delay: idx * 0.05 }
                  }
                  className="rounded-[22px] bg-[var(--surface-subtle)] px-5 py-5"
                >
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-2xl"
                    style={{
                      backgroundColor: `var(${softVar})`,
                      color: `var(${categoryVar})`,
                    }}
                  >
                    <Icon className="h-5 w-5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-[var(--ink-primary)]">{title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">{text}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-hairline)] py-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/gather_icon.png"
              alt="Gather"
              width={20}
              height={20}
              className="h-5 w-5 rounded-[5px] object-cover"
            />
            <span className="text-xs font-semibold text-[var(--ink-primary)]">Gather</span>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            Multi-tenant event management &amp; QR ticketing
          </p>
        </div>
      </footer>
    </div>
  );
}
