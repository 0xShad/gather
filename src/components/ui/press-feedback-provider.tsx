"use client";

import * as React from "react";

const INTERACTIVE_SELECTOR =
  'button, a[class*="rounded"], [role="button"], [role="tab"], summary, [data-press]';
const PRESS_HYSTERESIS_PX = 10;

type PressTier = "solid" | "subtle";

function parseRgbaAlpha(color: string): number {
  if (!color || color === "transparent") return 0;
  const match = color.match(/rgba?\([^,]+,[^,]+,[^,]+(?:,\s*([\d.]+))?\)/i);
  if (!match) return 1;
  return match[1] !== undefined ? Number.parseFloat(match[1]) : 1;
}

function classifyTier(el: HTMLElement): PressTier | null {
  const override = el.getAttribute("data-press");
  if (override === "none") return null;
  if (override === "solid" || override === "subtle") return override;

  if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") {
    return null;
  }

  const role = el.getAttribute("role");
  if (role === "tab") return "subtle";

  const rect = el.getBoundingClientRect();
  const styles = window.getComputedStyle(el);
  const bgAlpha = parseRgbaAlpha(styles.backgroundColor);
  const borderAlpha = parseRgbaAlpha(styles.borderTopColor);

  if (bgAlpha >= 0.85) return "solid";
  if (rect.width <= 42 && rect.height <= 42 && bgAlpha < 0.25) return "subtle";
  if (bgAlpha > 0.04 || borderAlpha > 0.08) return "solid";
  return "subtle";
}

function isReducedMotion(): boolean {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function isDarkMode(): boolean {
  return typeof document !== "undefined" && document.documentElement.classList.contains("dark");
}

function spawnSpecularWave(
  overlay: HTMLDivElement,
  el: HTMLElement,
  tier: PressTier,
  clientX: number,
  clientY: number
) {
  if (isReducedMotion() || typeof el.animate !== "function") return;

  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const styles = window.getComputedStyle(el);
  const clip = document.createElement("div");
  clip.style.position = "fixed";
  clip.style.left = `${rect.left}px`;
  clip.style.top = `${rect.top}px`;
  clip.style.width = `${rect.width}px`;
  clip.style.height = `${rect.height}px`;
  clip.style.borderRadius = styles.borderRadius || "12px";
  clip.style.overflow = "hidden";
  clip.style.pointerEvents = "none";
  clip.style.color = styles.color;

  const originX = clientX - rect.left;
  const originY = clientY - rect.top;

  const maxDistX = Math.max(originX, rect.width - originX);
  const maxDistY = Math.max(originY, rect.height - originY);
  const maxRadius = Math.hypot(maxDistX, maxDistY);

  if (tier === "solid") {
    const flash = document.createElement("div");
    flash.style.position = "absolute";
    flash.style.inset = "0";
    flash.style.backgroundColor = "currentColor";
    flash.style.opacity = "0.08";
    clip.appendChild(flash);

    flash.animate([{ opacity: 0.08 }, { opacity: 0 }], {
      duration: 190,
      easing: "ease-out",
      fill: "forwards",
    });
  }

  const ring = document.createElement("div");
  const overshoot = tier === "solid" ? 1.12 : 0.96;
  const size = Math.max(24, maxRadius * 2 * overshoot);

  ring.style.position = "absolute";
  ring.style.left = `${originX - size / 2}px`;
  ring.style.top = `${originY - size / 2}px`;
  ring.style.width = `${size}px`;
  ring.style.height = `${size}px`;
  ring.style.borderRadius = "9999px";
  ring.style.background =
    tier === "solid"
      ? "radial-gradient(circle, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.06) 55%, transparent 72%)"
      : "radial-gradient(circle, currentColor 0%, transparent 70%)";
  ring.style.opacity = tier === "solid" ? "0.7" : "0.14";
  ring.style.transform = "scale(0.15)";
  clip.appendChild(ring);

  overlay.appendChild(clip);

  const duration = tier === "solid" ? 400 : 320;
  const anim = ring.animate(
    [
      { transform: "scale(0.15)", opacity: tier === "solid" ? 0.7 : 0.14 },
      { transform: "scale(1)", opacity: 0 },
    ],
    {
      duration,
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      fill: "forwards",
    }
  );

  anim.onfinish = () => {
    clip.remove();
  };
}

export function PressFeedbackProvider() {
  const overlayRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    let activeEl: HTMLElement | null = null;
    let activeTier: PressTier | null = null;
    let prevTransition = "";
    let prevTranslate = "";
    let prevFilter = "";
    let prevOpacity = "";

    const applyHold = (el: HTMLElement, tier: PressTier) => {
      prevTransition = el.style.transition;
      prevTranslate = el.style.translate;
      prevFilter = el.style.filter;
      prevOpacity = el.style.opacity;

      const reduced = isReducedMotion();
      el.style.transition =
        "translate 70ms cubic-bezier(0.2, 0, 0, 1), filter 70ms cubic-bezier(0.2, 0, 0, 1), opacity 70ms ease-out";

      if (reduced) {
        el.style.opacity = tier === "solid" ? "0.84" : "0.76";
      } else if (tier === "solid") {
        el.style.translate = "0 1.5px";
        el.style.filter = "brightness(0.94)";
      } else {
        el.style.filter = isDarkMode() ? "brightness(1.12)" : "brightness(0.94)";
      }
    };

    const releaseHold = () => {
      if (!activeEl) return;
      const el = activeEl;
      const restoreTransition = prevTransition;
      const restoreTranslate = prevTranslate;
      const restoreFilter = prevFilter;
      const restoreOpacity = prevOpacity;

      el.style.transition =
        "translate 220ms cubic-bezier(0.22, 1, 0.36, 1), filter 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease-out";
      el.style.translate = restoreTranslate;
      el.style.filter = restoreFilter;
      el.style.opacity = restoreOpacity;

      window.setTimeout(() => {
        if (el.isConnected) {
          el.style.transition = restoreTransition;
        }
      }, 230);

      activeEl = null;
      activeTier = null;
    };

    const withinHysteresis = (el: HTMLElement, x: number, y: number) => {
      const r = el.getBoundingClientRect();
      return (
        x >= r.left - PRESS_HYSTERESIS_PX &&
        x <= r.right + PRESS_HYSTERESIS_PX &&
        y >= r.top - PRESS_HYSTERESIS_PX &&
        y <= r.bottom + PRESS_HYSTERESIS_PX
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      const target = (e.target as Element | null)?.closest(
        INTERACTIVE_SELECTOR
      ) as HTMLElement | null;
      if (!target) return;

      const tier = classifyTier(target);
      if (!tier) return;

      releaseHold();
      activeEl = target;
      activeTier = tier;
      applyHold(target, tier);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!activeEl) return;
      if (!withinHysteresis(activeEl, e.clientX, e.clientY)) {
        releaseHold();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!activeEl || !activeTier) return;
      const el = activeEl;
      const tier = activeTier;
      const inside = withinHysteresis(el, e.clientX, e.clientY);
      releaseHold();

      if (inside && overlayRef.current) {
        spawnSpecularWave(overlayRef.current, el, tier, e.clientX, e.clientY);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const target = (e.target as Element | null)?.closest(
        INTERACTIVE_SELECTOR
      ) as HTMLElement | null;
      if (!target) return;

      const tier = classifyTier(target);
      if (!tier || !overlayRef.current) return;

      const rect = target.getBoundingClientRect();
      spawnSpecularWave(
        overlayRef.current,
        target,
        tier,
        rect.left + rect.width / 2,
        rect.top + rect.height / 2
      );
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointermove", onPointerMove, true);
    document.addEventListener("pointerup", onPointerUp, true);
    document.addEventListener("pointercancel", releaseHold, true);
    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      releaseHold();
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointermove", onPointerMove, true);
      document.removeEventListener("pointerup", onPointerUp, true);
      document.removeEventListener("pointercancel", releaseHold, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);

  return (
    <div
      ref={overlayRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
    />
  );
}
