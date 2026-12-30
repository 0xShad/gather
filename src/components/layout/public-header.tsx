"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "motion/react";
import { buttonClasses } from "@/components/ui/button";
import { ISLAND_SPRING, REDUCED_FADE } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface PublicHeaderProps {
  showScrollProgress?: boolean;
}

export function PublicHeader({ showScrollProgress = false }: PublicHeaderProps) {
  const prefersReducedMotion = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 240, damping: 32, restDelta: 0.001 });
  const [scrolled, setScrolled] = React.useState(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    setScrolled(latest > 36);
  });

  return (
    <>
      {showScrollProgress ? (
        <motion.div
          aria-hidden="true"
          style={{ scaleX }}
          className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-[var(--accent-primary)]"
        />
      ) : null}

      <header className="sticky top-4 z-40 flex h-20 items-start justify-center px-4 pt-3">
        <motion.div
          layout
          transition={prefersReducedMotion ? REDUCED_FADE : ISLAND_SPRING}
          className={cn(
            "glass-surface flex items-center justify-between rounded-full border border-[var(--border-hairline)] transition-all",
            scrolled
              ? "gap-3 px-3 py-1.5 shadow-[var(--shadow-island-scrolled)] md:gap-5 md:px-4"
              : "gap-4 px-3.5 py-2 shadow-[var(--shadow-island)] md:gap-7 md:px-5"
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

          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-1.5">
            <Link
              href="/events"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              Events
            </Link>
            <Link
              href="/login"
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className={buttonClasses("primary", "sm", "h-8 rounded-full px-4 text-xs")}
            >
              Get started
            </Link>
          </nav>
        </motion.div>
      </header>
    </>
  );
}
