"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "motion/react";
import { Laptop, NavArrowLeft, NavArrowRight, SmartphoneDevice } from "iconoir-react";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { CARD_SPRING, REDUCED_FADE, TAB_SPRING } from "@/lib/motion";

type DeviceGroup = "macbook" | "iphone";

interface MockupItem {
  id: string;
  src: string;
  alt: string;
  label: string;
  description: string;
  /** Subtle visual balance offset for staggered studio pairs */
  offsetClass?: string;
}

interface DeviceSlide {
  id: DeviceGroup;
  index: number;
  eyebrow: string;
  summary: string;
  items: readonly MockupItem[];
}

const SLIDES: readonly [DeviceSlide, DeviceSlide] = [
  {
    id: "macbook",
    index: 0,
    eyebrow: "Desktop Workspace · MacBook",
    summary:
      "Monitor 14-day registration velocity, live SSE check-ins, and attendee rosters from one calm command center.",
    items: [
      {
        id: "macbook-overview",
        src: "/mockups/macbook-dashboard.webp",
        alt: "MacBook Pro angled view displaying Gather Live Studio organization overview with check-in velocity and analytics charts",
        label: "Workspace Overview",
        description:
          "14-day activity trends, check-in velocity, and top event performance across your organization.",
      },
      {
        id: "macbook-attendance",
        src: "/mockups/macbook-overview.webp",
        alt: "MacBook Pro front view displaying Gather live event attendance dashboard with real-time metrics and scanner launch",
        label: "Live Event Attendance",
        description:
          "Real-time SSE attendance counters, searchable attendee roster, CSV export, and door scanner launch.",
      },
    ],
  },
  {
    id: "iphone",
    index: 1,
    eyebrow: "Mobile & Door Pass · iPhone",
    summary:
      "Built mobile-first for organizers checking numbers on the move and guests presenting encrypted QR passes at the door.",
    items: [
      {
        id: "iphone-overview",
        src: "/mockups/overview-portrait.png",
        alt: "iPhone upright view displaying Gather Live Studio mobile workspace with published counts and check-in velocity",
        label: "Workspace on Mobile",
        description:
          "Check published events, registrations, and live check-in velocity right from your phone.",
        offsetClass: "sm:translate-y-2",
      },
      {
        id: "iphone-ticket",
        src: "/mockups/ticket-left.png",
        alt: "iPhone angled view displaying an active Gather encrypted QR ticket pass with Add to Calendar and Print actions",
        label: "Encrypted QR Ticket Pass",
        description:
          "Owner-only high-entropy QR passes with one-tap .ics calendar export and instant print layout.",
        offsetClass: "sm:-translate-y-2",
      },
    ],
  },
] as const;

const SLIDE_BY_ID: Record<DeviceGroup, DeviceSlide> = {
  macbook: SLIDES[0],
  iphone: SLIDES[1],
};

const SWIPE_THRESHOLD_PX = 55;

export function MockupShowcase() {
  const prefersReducedMotion = useReducedMotion();
  const [activeGroup, setActiveGroup] = React.useState<DeviceGroup>("macbook");
  const [direction, setDirection] = React.useState<1 | -1>(1);

  const currentSlide = SLIDE_BY_ID[activeGroup];

  const selectGroup = React.useCallback(
    (nextGroup: DeviceGroup) => {
      if (nextGroup === activeGroup) {
        return;
      }
      const nextIndex = SLIDE_BY_ID[nextGroup].index;
      setDirection(nextIndex > currentSlide.index ? 1 : -1);
      setActiveGroup(nextGroup);
    },
    [activeGroup, currentSlide.index]
  );

  const stepSlide = React.useCallback(
    (delta: 1 | -1) => {
      const nextIndex = (currentSlide.index + delta + SLIDES.length) % SLIDES.length;
      const nextSlide = SLIDES[nextIndex] ?? SLIDES[0];
      setDirection(delta);
      setActiveGroup(nextSlide.id);
    },
    [currentSlide.index]
  );

  const handleDragEnd = React.useCallback(
    (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      if (info.offset.x <= -SWIPE_THRESHOLD_PX) {
        stepSlide(1);
      } else if (info.offset.x >= SWIPE_THRESHOLD_PX) {
        stepSlide(-1);
      }
    },
    [stepSlide]
  );

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        stepSlide(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepSlide(-1);
      }
    },
    [stepSlide]
  );

  const isPhoneSlide = activeGroup === "iphone";

  return (
    <section className="py-6 pb-16" aria-label="Inside Gather" onKeyDown={handleKeyDown}>
      <div className="rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 shadow-[var(--shadow-card)] sm:rounded-[28px] sm:p-8">
        {/* Header & Device Group Switcher */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              Inside the Workspace
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[28px]">
              Built for desktop command and mobile doors
            </h2>
          </div>

          <SegmentedTabs<DeviceGroup>
            layoutId="landing-mockup-device-tabs"
            value={activeGroup}
            onChange={selectGroup}
            items={[
              {
                value: "macbook",
                label: "MacBook",
                icon: <Laptop className="h-4 w-4 shrink-0" strokeWidth={1.8} />,
              },
              {
                value: "iphone",
                label: "iPhone",
                icon: <SmartphoneDevice className="h-4 w-4 shrink-0" strokeWidth={1.8} />,
              },
            ]}
          />
        </div>

        {/* Studio Mockup Stage */}
        <div className="relative mt-6 overflow-hidden rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-7 sm:px-8 sm:py-10">
          {/* Ambient studio radial glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.92)_0%,rgba(244,244,245,0.45)_52%,transparent_100%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.06)_0%,rgba(255,255,255,0.015)_52%,transparent_100%)]"
          />

          {/* Subtle top specular hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-black/10 to-transparent dark:via-white/15"
          />

          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={activeGroup}
              custom={direction}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * 56 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * -56 }}
              transition={prefersReducedMotion ? REDUCED_FADE : TAB_SPRING}
              drag={prefersReducedMotion ? false : "x"}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.16}
              onDragEnd={prefersReducedMotion ? undefined : handleDragEnd}
              className="relative z-10 cursor-grab active:cursor-grabbing"
            >
              <div
                className={
                  isPhoneSlide
                    ? "mx-auto grid max-w-3xl items-end gap-8 sm:grid-cols-2 sm:gap-10"
                    : "grid items-end gap-7 md:grid-cols-2 md:gap-8"
                }
              >
                {currentSlide.items.map((item) => (
                  <figure
                    key={item.id}
                    className={`flex flex-col items-center text-center ${item.offsetClass ?? ""}`}
                  >
                    <motion.div
                      whileHover={prefersReducedMotion ? undefined : { y: -6, scale: 1.015 }}
                      transition={prefersReducedMotion ? REDUCED_FADE : CARD_SPRING}
                      className={
                        isPhoneSlide
                          ? "flex h-[320px] w-full items-center justify-center sm:h-[420px]"
                          : "flex aspect-[4/3] w-full items-center justify-center"
                      }
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.src}
                        alt={item.alt}
                        draggable={false}
                        className={
                          isPhoneSlide
                            ? "h-full w-auto max-w-full object-contain drop-shadow-[0_24px_34px_rgba(15,23,42,0.22)] select-none dark:drop-shadow-[0_28px_42px_rgba(0,0,0,0.68)]"
                            : "h-full w-full object-contain drop-shadow-[0_24px_34px_rgba(15,23,42,0.18)] select-none dark:drop-shadow-[0_28px_42px_rgba(0,0,0,0.68)]"
                        }
                      />
                    </motion.div>

                    <figcaption className="mt-4 max-w-sm space-y-1">
                      <p className="text-sm font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
                        {item.label}
                      </p>
                      <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                        {item.description}
                      </p>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer Controls: Summary + Progress Bars + Prev/Next */}
        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <p className="font-mono text-[11px] font-medium tracking-[0.06em] text-[var(--ink-muted)] uppercase">
              {currentSlide.eyebrow}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
              {currentSlide.summary}
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            {/* Clickable Slide Bars */}
            <div className="flex items-center gap-2" role="tablist" aria-label="Mockup slides">
              {SLIDES.map((slide) => {
                const isActive = slide.id === activeGroup;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Show ${slide.id === "macbook" ? "MacBook" : "iPhone"} mockups`}
                    onClick={() => selectGroup(slide.id)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      isActive
                        ? "w-8 bg-[var(--ink-primary)]"
                        : "w-3 bg-[var(--border-strong)] hover:bg-[var(--ink-muted)]"
                    }`}
                  />
                );
              })}
            </div>

            <span className="font-mono text-[11px] font-medium text-[var(--ink-muted)] tabular-nums">
              0{currentSlide.index + 1} / 0{SLIDES.length}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepSlide(-1)}
                aria-label="Previous mockup group"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              >
                <NavArrowLeft className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => stepSlide(1)}
                aria-label="Next mockup group"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              >
                <NavArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
