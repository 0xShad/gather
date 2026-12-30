"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Slider } from "@base-ui/react/slider";
import { SoundHigh, SoundOff } from "iconoir-react";
import {
  bind,
  play,
  setEnabled as cuelumeSetEnabled,
  setTheme as cuelumeSetTheme,
  setVolume as cuelumeSetVolume,
  unlock,
  type PlayOptions,
  type SoundName,
} from "cuelume";
import { ICON_SPRING, REDUCED_FADE, THUMB_SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

const SOUND_ENABLED_KEY = "gather-sound";
const SOUND_VOLUME_KEY = "gather-sound-volume";
const DEFAULT_VOLUME = 0.45;

export type CueName = "success" | "error" | "loading" | "toggle" | SoundName;

interface SoundContextValue {
  enabled: boolean;
  volume: number;
  setEnabled: (enabled: boolean) => void;
  toggleEnabled: () => void;
  setVolume: (volume: number) => void;
  playCue: (cue: CueName, options?: PlayOptions) => void;
}

const SoundContext = React.createContext<SoundContextValue | null>(null);

function safePlay(cue: SoundName, options?: PlayOptions) {
  try {
    play(cue, options);
  } catch {
    // Web Audio may be blocked or unavailable
  }
}

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabledState] = React.useState(true);
  const [volume, setVolumeState] = React.useState(DEFAULT_VOLUME);

  React.useEffect(() => {
    let initialEnabled = true;
    let initialVolume = DEFAULT_VOLUME;

    try {
      const storedEnabled = localStorage.getItem(SOUND_ENABLED_KEY);
      if (storedEnabled !== null) {
        initialEnabled = storedEnabled !== "false";
      }
      const storedVol = localStorage.getItem(SOUND_VOLUME_KEY);
      if (storedVol !== null) {
        const parsed = Number.parseFloat(storedVol);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
          initialVolume = parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }

    setEnabledState(initialEnabled);
    setVolumeState(initialVolume);

    try {
      cuelumeSetTheme("default");
      cuelumeSetEnabled(initialEnabled);
      cuelumeSetVolume(initialVolume);
    } catch {
      // Ignore audio init errors
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === SOUND_ENABLED_KEY) {
        const next = e.newValue !== "false";
        setEnabledState(next);
        try {
          cuelumeSetEnabled(next);
        } catch {
          // Ignore
        }
      } else if (e.key === SOUND_VOLUME_KEY && e.newValue !== null) {
        const parsed = Number.parseFloat(e.newValue);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
          setVolumeState(parsed);
          try {
            cuelumeSetVolume(parsed);
          } catch {
            // Ignore
          }
        }
      }
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Declarative binding + automatic fallback cue map for standard controls
  React.useEffect(() => {
    let unbind: (() => void) | undefined;
    try {
      unbind = bind(document);
    } catch {
      // Ignore SSR/test env
    }

    const hasExplicitCue = (el: Element | null) => {
      if (!el) return false;
      return Boolean(
        el.closest(
          "[data-cuelume-silent], [data-cuelume-tap], [data-cuelume-select], [data-cuelume-toggle], [data-cuelume-open], [data-cuelume-close], [data-cuelume-navigate], [data-cuelume-type]"
        )
      );
    };

    const onClick = (event: MouseEvent) => {
      if (!enabled) return;
      const target = event.target as Element | null;
      if (!target || hasExplicitCue(target)) return;

      // Keep text inputs & textareas intentionally silent
      if (target.closest("input:not([type='checkbox']):not([type='radio']), textarea")) {
        return;
      }

      const checkboxOrRadio = target.closest("input[type='checkbox'], input[type='radio']");
      if (checkboxOrRadio) {
        safePlay("toggle");
        return;
      }

      const tabOrSelect = target.closest("[role='tab'], select");
      if (tabOrSelect) {
        safePlay("select");
        return;
      }

      const link = target.closest("a[href]");
      if (link) {
        safePlay("navigate");
        return;
      }

      const button = target.closest("button, [role='button'], summary");
      if (button && !(button as HTMLButtonElement).disabled) {
        safePlay("tap");
      }
    };

    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      unbind?.();
    };
  }, [enabled]);

  const setEnabled = React.useCallback((next: boolean) => {
    setEnabledState(next);
    try {
      cuelumeSetEnabled(next);
      localStorage.setItem(SOUND_ENABLED_KEY, String(next));
      if (next) {
        void unlock();
        safePlay("toggle");
      }
    } catch {
      // Ignore
    }
  }, []);

  const toggleEnabled = React.useCallback(() => {
    setEnabled(!enabled);
  }, [enabled, setEnabled]);

  const setVolume = React.useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, next));
    setVolumeState(clamped);
    try {
      cuelumeSetVolume(clamped);
      localStorage.setItem(SOUND_VOLUME_KEY, String(clamped));
    } catch {
      // Ignore
    }
  }, []);

  const playCue = React.useCallback(
    (cue: CueName, options?: PlayOptions) => {
      if (!enabled) return;
      safePlay(cue, options);
    },
    [enabled]
  );

  const value = React.useMemo(
    () => ({ enabled, volume, setEnabled, toggleEnabled, setVolume, playCue }),
    [enabled, volume, setEnabled, toggleEnabled, setVolume, playCue]
  );

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound() {
  const ctx = React.useContext(SoundContext);
  if (!ctx) {
    throw new Error("useSound must be used within a SoundProvider");
  }
  return ctx;
}

export function SoundToggle({ className }: { className?: string }) {
  const { enabled, toggleEnabled } = useSound();
  const prefersReducedMotion = useReducedMotion();

  return (
    <button
      type="button"
      onClick={toggleEnabled}
      data-cuelume-silent=""
      aria-label={enabled ? "Mute UI sounds" : "Enable UI sounds"}
      title={enabled ? "Mute UI sounds" : "Enable UI sounds"}
      className={cn(
        "relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]",
        className
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {enabled ? (
          <motion.span
            key="sound-on"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
            transition={prefersReducedMotion ? REDUCED_FADE : ICON_SPRING}
            className="inline-flex items-center justify-center"
          >
            <SoundHigh className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
          </motion.span>
        ) : (
          <motion.span
            key="sound-off"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
            transition={prefersReducedMotion ? REDUCED_FADE : ICON_SPRING}
            className="inline-flex items-center justify-center text-[var(--ink-muted)]"
          >
            <SoundOff className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

export function SoundVolumeControl({ className }: { className?: string }) {
  const { enabled, volume, setVolume, playCue } = useSound();
  const prefersReducedMotion = useReducedMotion();
  const pct = Math.round(volume * 100);

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Slider.Root
        value={pct}
        min={0}
        max={100}
        step={5}
        disabled={!enabled}
        onValueChange={(val) => {
          const next = Array.isArray(val) ? val[0] : val;
          setVolume((next ?? 0) / 100);
        }}
        onValueCommitted={() => {
          playCue("tap");
        }}
        className="relative flex w-full items-center py-2 disabled:opacity-50"
        aria-label="UI sound volume"
      >
        <Slider.Control className="relative flex w-full touch-none items-center select-none">
          <Slider.Track className="relative h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
            <Slider.Indicator className="h-full rounded-full bg-[var(--accent-primary)] transition-[width] duration-150" />
          </Slider.Track>
          <Slider.Thumb
            render={(props) => (
              <motion.span
                {...(props as React.ComponentProps<typeof motion.span>)}
                whileHover={prefersReducedMotion ? undefined : { scale: 1.18 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
                transition={THUMB_SPRING}
                className="block size-4 rounded-full border-2 border-[var(--accent-primary)] bg-[var(--surface-elevated)] shadow-sm ring-[var(--accent-soft)] hover:ring-4 focus-visible:ring-4 focus-visible:outline-none"
              />
            )}
          />
        </Slider.Control>
      </Slider.Root>
      <span className="w-9 text-right font-mono text-xs text-[var(--ink-muted)] tabular-nums">
        {pct}%
      </span>
    </div>
  );
}
