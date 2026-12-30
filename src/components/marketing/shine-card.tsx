"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export type ShineCardVariant = "elevated" | "subtle" | "orange" | "indigo";

export interface ShineCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: ShineCardVariant;
}

const VARIANT_CLASSES: Record<ShineCardVariant, string> = {
  elevated:
    "border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-[var(--shadow-card)] hover:border-[var(--border-strong)]",
  subtle:
    "border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-elevated)]",
  orange:
    "border-[#fdba74]/35 bg-gradient-to-b from-[#ea580c] via-[#f97316] to-[#c2410c] text-white shadow-[0_18px_42px_-16px_rgba(234,88,12,0.5)] hover:border-[#fed7aa]/60",
  indigo:
    "border-[#818cf8]/30 bg-gradient-to-b from-[#1e1b4b] via-[#272463] to-[#17153b] text-white shadow-[var(--shadow-card)] hover:border-[#a5b4fc]/55",
};

const BEAM_CLASSES: Record<ShineCardVariant, string> = {
  elevated: "via-white/55 dark:via-white/14",
  subtle: "via-white/60 dark:via-white/14",
  orange: "via-white/30",
  indigo: "via-white/22",
};

const AMBIENT_SHIMMER_CLASSES: Record<ShineCardVariant, string> = {
  elevated: "via-white/30 dark:via-white/[0.07]",
  subtle: "via-white/35 dark:via-white/[0.08]",
  orange: "via-white/18",
  indigo: "via-white/14",
};

export function ShineCard({
  variant = "elevated",
  className,
  children,
  onMouseEnter,
  onMouseLeave,
  ...props
}: ShineCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [hovered, setHovered] = React.useState(false);

  return (
    <div
      onMouseEnter={(e) => {
        setHovered(true);
        onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        setHovered(false);
        onMouseLeave?.(e);
      }}
      className={cn(
        "group relative overflow-hidden rounded-[24px] border transition-colors duration-300",
        VARIANT_CLASSES[variant],
        className
      )}
      {...props}
    >
      {/* Top-edge specular luminosity */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 z-20 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent opacity-70 transition-opacity duration-300 group-hover:opacity-100"
      />

      {/* Ambient continuous shimmering light */}
      {!prefersReducedMotion ? (
        <motion.div
          aria-hidden="true"
          initial={{ x: "-140%" }}
          animate={{ x: "180%" }}
          transition={{
            duration: 3.2,
            repeat: Infinity,
            repeatDelay: 4.5,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        >
          <div
            className={cn(
              "h-full w-1/3 -skew-x-12 bg-gradient-to-r from-transparent to-transparent",
              AMBIENT_SHIMMER_CLASSES[variant]
            )}
          />
        </motion.div>
      ) : null}

      {/* Angled hover light-beam shine sweep */}
      {!prefersReducedMotion ? (
        <motion.div
          aria-hidden="true"
          initial={{ x: "-140%" }}
          animate={{ x: hovered ? "160%" : "-140%" }}
          transition={{ duration: hovered ? 0.85 : 0.01, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
        >
          <div
            className={cn(
              "h-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent to-transparent",
              BEAM_CLASSES[variant]
            )}
          />
        </motion.div>
      ) : null}

      {children}
    </div>
  );
}
