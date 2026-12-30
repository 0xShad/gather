"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { HalfMoon, SunLight } from "iconoir-react";
import { ICON_SPRING, REDUCED_FADE } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type Theme = "light" | "dark";

const STORAGE_KEY = "gather-theme";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

function applyThemeClass(theme: Theme) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<Theme>("light");

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      const initial: Theme = stored === "dark" ? "dark" : "light";
      setThemeState(initial);
      applyThemeClass(initial);
    } catch {
      // Ignore storage errors in restricted environments
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next: Theme = e.newValue === "dark" ? "dark" : "light";
        setThemeState(next);
        applyThemeClass(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setTheme = React.useCallback((next: Theme) => {
    setThemeState(next);
    applyThemeClass(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = React.useCallback(() => {
    setThemeState((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      applyThemeClass(next);
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const value = React.useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      data-cuelume-toggle=""
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]",
        className
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="moon"
            initial={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, rotate: -30, scale: 0.8 }
            }
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, rotate: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, rotate: 30, scale: 0.8 }}
            transition={prefersReducedMotion ? REDUCED_FADE : ICON_SPRING}
            className="inline-flex items-center justify-center"
          >
            <HalfMoon className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
          </motion.span>
        ) : (
          <motion.span
            key="sun"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, rotate: 30, scale: 0.8 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, rotate: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, rotate: -30, scale: 0.8 }}
            transition={prefersReducedMotion ? REDUCED_FADE : ICON_SPRING}
            className="inline-flex items-center justify-center"
          >
            <SunLight className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
