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
  offsetClass?: string;
}

interface DeviceSlide {
  id: DeviceGroup;
  index: number;
  items: readonly MockupItem[];
}

const SLIDES: readonly [DeviceSlide, DeviceSlide] = [
  {
    id: "macbook",
    index: 0,
    items: [
      {
        id: "macbook-overview",
        src: "/mockups/macbook-dashboard.webp",
        alt: "MacBook Pro angled view displaying Gather Live Studio organization overview",
      },
      {
        id: "macbook-attendance",
        src: "/mockups/macbook-overview.webp",
        alt: "MacBook Pro front view displaying Gather live event attendance dashboard",
      },
    ],
  },
  {
    id: "iphone",
    index: 1,
    items: [
      {
        id: "iphone-overview",
        src: "/mockups/overview-portrait.png",
        alt: "iPhone upright view displaying Gather Live Studio mobile workspace",
        offsetClass: "sm:translate-y-3",
      },
      {
        id: "iphone-ticket",
        src: "/mockups/ticket-left.png",
        alt: "iPhone angled view displaying an active Gather encrypted QR ticket pass",
        offsetClass: "sm:-translate-y-3",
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
    <section
      className="relative py-8 pb-16 sm:py-12 sm:pb-20"
      aria-label="Product showcase"
      onKeyDown={handleKeyDown}
    >
      {/* Frameless Floating Mockup Stage + Flanking Slide Arrows */}
      <div className="relative flex items-center justify-center sm:px-14">
        <button
          type="button"
          onClick={() => stepSlide(-1)}
          aria-label="Previous mockup group"
          className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/85 text-[var(--ink-secondary)] shadow-[var(--shadow-subtle)] backdrop-blur-md transition-all hover:scale-105 hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] active:scale-95 sm:absolute sm:left-0 sm:z-20 sm:inline-flex"
        >
          <NavArrowLeft className="h-5 w-5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
        </button>

        <div className="w-full overflow-x-clip">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={activeGroup}
              custom={direction}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * 64 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * -64 }}
              transition={prefersReducedMotion ? REDUCED_FADE : TAB_SPRING}
              drag={prefersReducedMotion ? false : "x"}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.16}
              onDragEnd={prefersReducedMotion ? undefined : handleDragEnd}
              className="cursor-grab py-4 active:cursor-grabbing sm:py-6"
            >
              <div
                className={
                  isPhoneSlide
                    ? "mx-auto grid max-w-3xl items-center gap-8 sm:grid-cols-2 sm:gap-12"
                    : "grid items-center gap-4 md:grid-cols-2 md:gap-2 lg:gap-4"
                }
              >
                {currentSlide.items.map((item) => (
                  <motion.div
                    key={item.id}
                    whileHover={prefersReducedMotion ? undefined : { y: -6, scale: 1.015 }}
                    transition={prefersReducedMotion ? REDUCED_FADE : CARD_SPRING}
                    className={`flex w-full items-center justify-center ${
                      isPhoneSlide
                        ? "h-[340px] sm:h-[460px]"
                        : "h-[300px] sm:h-[440px] lg:h-[540px] xl:h-[600px]"
                    } ${item.offsetClass ?? ""}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.src}
                      alt={item.alt}
                      draggable={false}
                      className={
                        isPhoneSlide
                          ? "h-full w-auto max-w-full object-contain drop-shadow-[0_26px_38px_rgba(15,23,42,0.22)] select-none dark:drop-shadow-[0_30px_46px_rgba(0,0,0,0.72)]"
                          : "h-full w-full scale-[1.16] object-contain drop-shadow-[0_26px_38px_rgba(15,23,42,0.18)] select-none sm:scale-[1.2] dark:drop-shadow-[0_30px_46px_rgba(0,0,0,0.72)]"
                      }
                    />
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <button
          type="button"
          onClick={() => stepSlide(1)}
          aria-label="Next mockup group"
          className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/85 text-[var(--ink-secondary)] shadow-[var(--shadow-subtle)] backdrop-blur-md transition-all hover:scale-105 hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] active:scale-95 sm:absolute sm:right-0 sm:z-20 sm:inline-flex"
        >
          <NavArrowRight className="h-5 w-5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
        </button>
      </div>

      {/* Centered Pill Switcher (+ Compact Mobile Arrows) */}
      <div className="mt-6 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => stepSlide(-1)}
          aria-label="Previous mockup group"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/85 text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] sm:hidden"
        >
          <NavArrowLeft className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
        </button>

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

        <button
          type="button"
          onClick={() => stepSlide(1)}
          aria-label="Next mockup group"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)]/85 text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] sm:hidden"
        >
          <NavArrowRight className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
