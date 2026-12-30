"use client";

import * as React from "react";
import Link from "next/link";
import { Menu, Xmark } from "iconoir-react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import { buttonClasses } from "@/components/ui/button";
import { ISLAND_SPRING, MODAL_SPRING, REDUCED_FADE } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface PublicHeaderProps {
  showScrollProgress?: boolean;
}

const NAV_LINKS = [
  { href: "/#features", label: "Features" },
  { href: "/#workflow", label: "How it works" },
  { href: "/events", label: "Events" },
  { href: "/#faq", label: "FAQ" },
] as const;

export function PublicHeader({ showScrollProgress = false }: PublicHeaderProps) {
  const prefersReducedMotion = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 240, damping: 32, restDelta: 0.001 });
  const [scrolled, setScrolled] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    setScrolled(latest > 36);
  });

  React.useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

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
              ? "gap-3 px-3 py-1.5 shadow-[var(--shadow-island-scrolled)] md:gap-6 md:px-4"
              : "gap-4 px-3.5 py-2 shadow-[var(--shadow-island)] md:gap-8 md:px-5"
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

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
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

            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="public-mobile-nav"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] md:hidden"
            >
              {mobileMenuOpen ? (
                <Xmark className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          </div>
        </motion.div>
      </header>

      <AnimatePresence>
        {mobileMenuOpen ? (
          <motion.div
            key="mobile-nav-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={REDUCED_FADE}
            className="fixed inset-0 z-30 bg-[var(--surface-scrim)] backdrop-blur-xs md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.nav
              id="public-mobile-nav"
              aria-label="Mobile navigation"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
              transition={prefersReducedMotion ? REDUCED_FADE : MODAL_SPRING}
              onClick={(e) => e.stopPropagation()}
              className="mx-4 mt-24 rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-4 shadow-[var(--shadow-modal)]"
            >
              <div className="flex flex-col gap-1">
                {NAV_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-[12px] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-3">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className={buttonClasses("outline", "sm", "h-10 rounded-full text-xs")}
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className={buttonClasses("primary", "sm", "h-10 rounded-full text-xs")}
                >
                  Get started
                </Link>
              </div>
            </motion.nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
