"use client";

import * as React from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";

export type AnnotationStyle =
  "selection-box" | "underline" | "ring" | "highlight" | "strike" | "comment";

export interface CursorMotionConfig {
  /** Base stagger between consecutive cursors when `delayMs` is not specified (ms). */
  staggerMs?: number;
  /** Default flight duration between resting position and target word (ms). */
  flightDurationMs?: number;
  /** Default hold duration on the targeted word (ms). */
  holdMs?: number;
  /** Whether the cursor sequence loops continuously. */
  loop?: boolean;
  /** Pause after all cursors finish before starting the next loop (ms). */
  loopDelayMs?: number;
  /** Show subtle SVG curved flight-path traces behind flying cursors. */
  showFlightTrace?: boolean;
}

export interface CollaboratorTarget {
  id: string;
  label: string;
  color: string;
  /** Case-insensitive word to target in the headline (punctuation-stripped match). */
  word: string;
  annotationStyle: AnnotationStyle;
  /** Optional comment pill shown alongside the cursor when active. */
  comment?: string;
  /** Tilt angle in degrees for tilted selection reactions. */
  tiltDeg?: number;
  /** Optional override for stagger delay before this collaborator activates (ms). */
  delayMs?: number;
  /** Optional override for how long the collaborator holds the selection (ms). */
  holdMs?: number;
  /** Optional override for flight duration to the target word (ms). */
  flightDurationMs?: number;
  /** Curved midpoint arc offset (px) for the flight path from rest to target. */
  flightArc?: { x: number; y: number };
  /** Override whether this cursor renders its curved flight-path trace. */
  showFlightTrace?: boolean;
  /** Resting offset (px) relative to the target word when idle. */
  restOffset: { x: number; y: number };
}

interface WordRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const ELASTIC_POP_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 18,
  mass: 0.65,
};

const HERO_WORD_SPRING = {
  type: "spring" as const,
  stiffness: 260,
  damping: 26,
  mass: 0.9,
};

const REDUCED_FADE = { duration: 0.16 };

function CursorPointerSvg({ color }: { color: string }) {
  return (
    <svg
      width="18"
      height="20"
      viewBox="0 0 18 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.22)]"
      aria-hidden="true"
    >
      <path
        d="M2.2 1.8L16.2 9.4L9.7 11.4L6.4 17.6L2.2 1.8Z"
        fill={color}
        stroke="#ffffff"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function normalizeWord(word: string): string {
  return word.replace(/[.,!?;:]+$/g, "").toLowerCase();
}

function clamp(value: number, min: number, max: number): number {
  if (min > max) return min;
  return Math.min(Math.max(value, min), max);
}

interface CollaboratorCursorProps {
  target: CollaboratorTarget;
  rect: WordRect;
  containerWidth: number;
  containerHeight: number;
  isCompact: boolean;
  isActive: boolean;
  defaultFlightDurationMs: number;
  showFlightTrace: boolean;
  prefersReducedMotion: boolean | null;
}

function CollaboratorCursor({
  target,
  rect,
  containerWidth,
  containerHeight,
  isCompact,
  isActive,
  defaultFlightDurationMs,
  showFlightTrace,
  prefersReducedMotion,
}: CollaboratorCursorProps) {
  const progress = useMotionValue(0);

  const rawTargetX = rect.x + rect.width - 2;
  const rawTargetY = rect.y + rect.height - 4;
  const rawArc = target.flightArc ?? { x: 24, y: -26 };

  let targetX = rawTargetX;
  let targetY = rawTargetY;
  let restX = rect.x + rect.width * 0.5 + target.restOffset.x;
  let restY = rect.y + rect.height * 0.5 + target.restOffset.y;
  let arc = rawArc;

  if (isCompact && containerWidth > 0) {
    // Keep cursor pointer + name pill (~76px) safely inside narrow mobile viewports
    const minX = -6;
    const maxX = Math.max(minX, containerWidth - 76);
    const minY = -40;
    const maxY = containerHeight + 28;

    targetX = clamp(rawTargetX, minX, maxX);
    targetY = clamp(rawTargetY, minY, maxY);
    restX = clamp(rect.x + rect.width * 0.5 + target.restOffset.x * 0.28, minX, maxX);
    restY = clamp(rect.y + rect.height * 0.5 + target.restOffset.y * 0.42, minY, maxY);
    arc = { x: rawArc.x * 0.5, y: rawArc.y * 0.5 };
  }

  const rawCtrlX = (restX + targetX) / 2 + arc.x * 2;
  const rawCtrlY = (restY + targetY) / 2 + arc.y * 2;
  const ctrlX =
    isCompact && containerWidth > 0
      ? clamp(rawCtrlX, -6, Math.max(-6, containerWidth - 76))
      : rawCtrlX;
  const ctrlY =
    isCompact && containerWidth > 0 ? clamp(rawCtrlY, -40, containerHeight + 28) : rawCtrlY;
  const flightDurationSec = (target.flightDurationMs ?? defaultFlightDurationMs) / 1000;

  React.useEffect(() => {
    if (prefersReducedMotion) {
      progress.set(0);
      return;
    }

    const controls = animate(progress, isActive ? 1 : 0, {
      duration: flightDurationSec,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => controls.stop();
  }, [isActive, flightDurationSec, prefersReducedMotion, progress]);

  const x = useTransform(progress, (t) => {
    const inv = 1 - t;
    return inv * inv * restX + 2 * inv * t * ctrlX + t * t * targetX - 2.2;
  });

  const y = useTransform(progress, (t) => {
    const inv = 1 - t;
    return inv * inv * restY + 2 * inv * t * ctrlY + t * t * targetY - 1.8;
  });

  const traceOpacity = useTransform(progress, [0, 0.25, 0.85, 1], [0, 0.55, 0.45, 0.22]);

  const shouldShowTrace = target.showFlightTrace ?? showFlightTrace;

  return (
    <>
      {shouldShowTrace && !prefersReducedMotion ? (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible select-none"
        >
          <motion.path
            d={`M ${restX} ${restY} Q ${ctrlX} ${ctrlY} ${targetX} ${targetY}`}
            fill="none"
            stroke={target.color}
            strokeWidth="1.5"
            strokeDasharray="4 4"
            strokeLinecap="round"
            style={{ pathLength: progress, opacity: traceOpacity }}
          />
        </svg>
      ) : null}

      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-30 select-none"
        style={
          prefersReducedMotion
            ? { x: restX - 2.2, y: restY - 1.8, transformOrigin: "2.2px 1.8px" }
            : { x, y, transformOrigin: "2.2px 1.8px" }
        }
        initial={{ opacity: 0 }}
        animate={{
          opacity: prefersReducedMotion ? 0.9 : 1,
          scale: isCompact ? (isActive ? 0.94 : 0.86) : isActive ? 1.04 : 0.96,
        }}
        transition={prefersReducedMotion ? REDUCED_FADE : { duration: 0.2 }}
      >
        <motion.div
          className="relative"
          animate={
            prefersReducedMotion || isActive
              ? { x: 0, y: 0 }
              : isCompact
                ? {
                    x: [0, 4, -3, 2, 0],
                    y: [0, -4, 3, -2, 0],
                  }
                : {
                    x: [0, 7, -5, 4, 0],
                    y: [0, -6, 4, -3, 0],
                  }
          }
          transition={
            prefersReducedMotion || isActive
              ? { duration: 0.25, ease: "easeOut" }
              : {
                  duration: 5.5,
                  repeat: Infinity,
                  repeatType: "loop",
                  ease: "easeInOut",
                }
          }
        >
          <CursorPointerSvg color={target.color} />
          <div className="ml-3.5 -mt-1 flex items-center gap-1.5">
            <span
              style={{ backgroundColor: target.color }}
              className="inline-block rounded-full px-2 py-0.5 text-[10px] leading-tight font-semibold tracking-[-0.01em] text-white shadow-[0_4px_12px_rgba(0,0,0,0.16)] sm:px-2.5 sm:text-[11px]"
            >
              {target.label}
            </span>
            {target.comment && isActive ? (
              <motion.span
                initial={{ opacity: 0, scale: 0.85, x: -4 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={ELASTIC_POP_SPRING}
                style={{ borderColor: target.color }}
                className="inline-block rounded-full border bg-[var(--surface-elevated)] px-2 py-0.5 text-[10px] leading-tight font-medium text-[var(--ink-primary)] shadow-sm"
              >
                {target.comment}
              </motion.span>
            ) : null}
          </div>
        </motion.div>
      </motion.div>
    </>
  );
}

export interface CollaborativeHeadlineProps {
  text: string;
  targets: readonly CollaboratorTarget[];
  motionConfig?: CursorMotionConfig;
  /** "load" runs automatically on mount; "hover" activates only while `isTriggered` (or hovered) is true. */
  triggerMode?: "load" | "hover";
  /** External trigger state (e.g. from hovering headline, subheadline, or CTA buttons). */
  isTriggered?: boolean;
  className?: string;
}

export function CollaborativeHeadline({
  text,
  targets,
  motionConfig,
  triggerMode = "load",
  isTriggered,
  className,
}: CollaborativeHeadlineProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const wordRefs = React.useRef<Record<string, HTMLSpanElement | null>>({});
  const [layout, setLayout] = React.useState<{
    rects: Record<string, WordRect>;
    containerWidth: number;
    containerHeight: number;
    isCompact: boolean;
  }>({
    rects: {},
    containerWidth: 0,
    containerHeight: 0,
    isCompact: false,
  });
  const [activeIds, setActiveIds] = React.useState<Record<string, boolean>>({});
  const [selfHovered, setSelfHovered] = React.useState(false);
  const [isTouchDevice, setIsTouchDevice] = React.useState(false);
  const [replayNonce, setReplayNonce] = React.useState(0);

  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(hover: none)");
    setIsTouchDevice(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsTouchDevice(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const isTriggerActive =
    triggerMode === "load" || isTouchDevice ? true : Boolean(isTriggered ?? selfHovered);

  const staggerMs = motionConfig?.staggerMs ?? 1500;
  const defaultFlightDurationMs = motionConfig?.flightDurationMs ?? 780;
  const defaultHoldMs = motionConfig?.holdMs ?? 2400;
  const loop = motionConfig?.loop ?? true;
  const loopDelayMs = motionConfig?.loopDelayMs ?? 1400;
  const showFlightTrace = motionConfig?.showFlightTrace ?? true;

  const words = React.useMemo(() => text.trim().split(/\s+/).filter(Boolean), [text]);

  // Map each target id to the first matching word index
  const targetWordIndexMap = React.useMemo(() => {
    const map = new Map<number, CollaboratorTarget>();
    const usedIndices = new Set<number>();

    for (const target of targets) {
      const normalizedTarget = normalizeWord(target.word);
      const idx = words.findIndex(
        (w, i) => !usedIndices.has(i) && normalizeWord(w) === normalizedTarget
      );
      if (idx !== -1) {
        usedIndices.add(idx);
        map.set(idx, target);
      }
    }
    return map;
  }, [targets, words]);

  const measureRects = React.useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const containerWidth = container.offsetWidth;
    const containerHeight = container.offsetHeight;
    const viewportWidth = typeof window !== "undefined" ? window.innerWidth : containerWidth;
    const isCompact = viewportWidth < 640;

    const next: Record<string, WordRect> = {};
    for (const target of targets) {
      const el = wordRefs.current[target.id];
      if (!el) continue;
      next[target.id] = {
        x: el.offsetLeft,
        y: el.offsetTop,
        width: el.offsetWidth,
        height: el.offsetHeight,
      };
    }
    setLayout({ rects: next, containerWidth, containerHeight, isCompact });
  }, [targets]);

  React.useEffect(() => {
    measureRects();
    const container = containerRef.current;
    const observer =
      container && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => measureRects())
        : null;
    if (container && observer) {
      observer.observe(container);
    }

    if (typeof window !== "undefined") {
      window.addEventListener("resize", measureRects);
    }

    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(() => measureRects());
    }

    return () => {
      observer?.disconnect();
      if (typeof window !== "undefined") {
        window.removeEventListener("resize", measureRects);
      }
    };
  }, [measureRects]);

  // Staggered, customizable, looping collaborator timeline
  React.useEffect(() => {
    if (prefersReducedMotion || !isTriggerActive) {
      setActiveIds({});
      return;
    }

    const timers: ReturnType<typeof setTimeout>[] = [];
    const intervals: ReturnType<typeof setInterval>[] = [];

    let maxEndMs = 0;
    const schedule = targets.map((target, index) => {
      const delayMs = target.delayMs ?? (triggerMode === "hover" ? 60 : 550) + index * staggerMs;
      const holdMs = target.holdMs ?? defaultHoldMs;
      const flightMs = target.flightDurationMs ?? defaultFlightDurationMs;
      const endMs = delayMs + flightMs + holdMs;
      if (endMs > maxEndMs) {
        maxEndMs = endMs;
      }
      return { id: target.id, delayMs, endMs };
    });

    const cycleMs = Math.max(maxEndMs + loopDelayMs, 2600);

    const runCycle = () => {
      for (const item of schedule) {
        const startTimer = setTimeout(() => {
          setActiveIds((prev) => ({ ...prev, [item.id]: true }));
        }, item.delayMs);

        const endTimer = setTimeout(() => {
          setActiveIds((prev) => ({ ...prev, [item.id]: false }));
        }, item.endMs);

        timers.push(startTimer, endTimer);
      }
    };

    runCycle();
    if (loop) {
      const loopInterval = setInterval(runCycle, cycleMs);
      intervals.push(loopInterval);
    }

    return () => {
      timers.forEach(clearTimeout);
      intervals.forEach(clearInterval);
    };
  }, [
    prefersReducedMotion,
    isTriggerActive,
    triggerMode,
    targets,
    staggerMs,
    defaultFlightDurationMs,
    defaultHoldMs,
    loop,
    loopDelayMs,
    replayNonce,
  ]);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => {
        if (triggerMode === "hover") setSelfHovered(true);
      }}
      onMouseLeave={() => {
        if (triggerMode === "hover") setSelfHovered(false);
      }}
      onClick={() => {
        if (!prefersReducedMotion) {
          setActiveIds({});
          setReplayNonce((n) => n + 1);
        }
      }}
      className="relative mx-auto inline-block max-w-full cursor-pointer"
      title={prefersReducedMotion ? undefined : "Click to replay collaborator annotations"}
    >
      <h1 className={className}>
        {words.map((word, index) => {
          const target = targetWordIndexMap.get(index);
          const isActive = target ? Boolean(activeIds[target.id]) : false;
          const tilt = target?.tiltDeg ?? (target?.annotationStyle === "selection-box" ? -2.2 : 0);

          return (
            <span
              key={`${word}-${index}`}
              ref={(el) => {
                if (target) {
                  wordRefs.current[target.id] = el;
                }
              }}
              className="relative mr-[0.22em] inline-block pb-[0.08em] align-bottom last:mr-0"
            >
              {/* Annotation layer behind/around the targeted word */}
              {target && !prefersReducedMotion ? (
                <WordAnnotation target={target} isActive={isActive} tilt={tilt} />
              ) : null}

              <span className="inline-block overflow-hidden">
                <motion.span
                  className="relative z-10 inline-block"
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: 22, filter: "blur(6px)" }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : {
                          opacity: 1,
                          y: 0,
                          filter: "blur(0px)",
                          scale: isActive ? 1.055 : 1,
                          rotate: isActive ? tilt * 0.55 : 0,
                          color: isActive ? target?.color : undefined,
                        }
                  }
                  transition={
                    isActive
                      ? ELASTIC_POP_SPRING
                      : prefersReducedMotion
                        ? REDUCED_FADE
                        : { ...HERO_WORD_SPRING, delay: index * 0.045 }
                  }
                >
                  {word}
                </motion.span>
              </span>
            </span>
          );
        })}
      </h1>

      {targets.map((target) => {
        const rect = layout.rects[target.id];
        if (!rect) return null;

        return (
          <CollaboratorCursor
            key={target.id}
            target={target}
            rect={rect}
            containerWidth={layout.containerWidth}
            containerHeight={layout.containerHeight}
            isCompact={layout.isCompact}
            isActive={Boolean(activeIds[target.id])}
            defaultFlightDurationMs={defaultFlightDurationMs}
            showFlightTrace={showFlightTrace}
            prefersReducedMotion={prefersReducedMotion}
          />
        );
      })}
    </div>
  );
}

function WordAnnotation({
  target,
  isActive,
  tilt,
}: {
  target: CollaboratorTarget;
  isActive: boolean;
  tilt: number;
}) {
  if (target.annotationStyle === "selection-box") {
    return (
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{
          opacity: isActive ? 1 : 0,
          scale: isActive ? 1 : 0.9,
          rotate: isActive ? tilt : 0,
        }}
        transition={ELASTIC_POP_SPRING}
        style={{
          borderColor: target.color,
          backgroundColor: `${target.color}18`,
        }}
        className="pointer-events-none absolute -inset-x-2 -inset-y-1 z-0 rounded-lg border-2"
      >
        <span
          style={{ backgroundColor: target.color }}
          className="absolute -top-1 -left-1 h-2 w-2 rounded-[2px]"
        />
        <span
          style={{ backgroundColor: target.color }}
          className="absolute -right-1 -bottom-1 h-2 w-2 rounded-[2px]"
        />
      </motion.span>
    );
  }

  if (target.annotationStyle === "underline") {
    return (
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{
          scaleX: isActive ? 1 : 0,
          opacity: isActive ? 1 : 0,
        }}
        transition={ELASTIC_POP_SPRING}
        style={{ backgroundColor: target.color, originX: 0 }}
        className="pointer-events-none absolute right-0 -bottom-0.5 left-0 z-0 h-[3.5px] rounded-full"
      />
    );
  }

  if (target.annotationStyle === "ring") {
    return (
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{
          opacity: isActive ? 1 : 0,
          scale: isActive ? 1 : 0.88,
          rotate: isActive ? 1.5 : 0,
        }}
        transition={ELASTIC_POP_SPRING}
        style={{
          borderColor: target.color,
          backgroundColor: `${target.color}14`,
        }}
        className="pointer-events-none absolute -inset-x-2.5 -inset-y-1 z-0 rounded-full border-2"
      />
    );
  }

  if (target.annotationStyle === "highlight") {
    return (
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{
          scaleX: isActive ? 1 : 0,
          opacity: isActive ? 1 : 0,
          rotate: isActive ? tilt : 0,
        }}
        transition={ELASTIC_POP_SPRING}
        style={{ backgroundColor: `${target.color}28`, originX: 0 }}
        className="pointer-events-none absolute -inset-x-1.5 inset-y-0.5 z-0 rounded-md"
      />
    );
  }

  if (target.annotationStyle === "strike") {
    return (
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{
          scaleX: isActive ? 1 : 0,
          opacity: isActive ? 1 : 0,
        }}
        transition={ELASTIC_POP_SPRING}
        style={{ backgroundColor: target.color, originX: 0 }}
        className="pointer-events-none absolute top-1/2 right-0 left-0 z-20 h-[3px] -translate-y-1/2 rounded-full"
      />
    );
  }

  return null;
}
