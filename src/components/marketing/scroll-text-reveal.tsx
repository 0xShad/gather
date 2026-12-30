"use client";

import * as React from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { cn } from "@/lib/utils";

export interface ScrollTextRevealProps {
  text: string;
  highlightWords?: ReadonlySet<string> | readonly string[];
  eyebrow?: string;
  className?: string;
}

interface RevealWordProps {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
  isHighlighted: boolean;
  prefersReducedMotion: boolean | null;
}

function RevealWord({
  word,
  progress,
  range,
  isHighlighted,
  prefersReducedMotion,
}: RevealWordProps) {
  const opacity = useTransform(progress, range, [0.16, 1]);

  return (
    <motion.span
      style={{ opacity: prefersReducedMotion ? 1 : opacity }}
      className={cn(
        "mr-[0.26em] inline-block",
        isHighlighted ? "text-[var(--accent-primary)]" : "text-[var(--ink-primary)]"
      )}
    >
      {word}
    </motion.span>
  );
}

export function ScrollTextReveal({
  text,
  highlightWords,
  eyebrow,
  className,
}: ScrollTextRevealProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 0.82", "end 0.42"],
  });

  const normalizedHighlights = React.useMemo(() => {
    if (!highlightWords) {
      return new Set<string>();
    }
    const list = Array.isArray(highlightWords) ? highlightWords : Array.from(highlightWords);
    return new Set(list.map((item) => item.toLowerCase()));
  }, [highlightWords]);

  const words = React.useMemo(() => text.trim().split(/\s+/).filter(Boolean), [text]);
  const totalWords = Math.max(words.length, 1);

  return (
    <div ref={containerRef} className={cn("py-14 sm:py-20", className)}>
      {eyebrow ? (
        <p className="mb-5 font-mono text-[11px] font-medium tracking-[0.08em] text-[var(--ink-muted)] uppercase">
          {eyebrow}
        </p>
      ) : null}

      <p className="max-w-4xl text-3xl leading-[1.16] font-semibold tracking-[-0.035em] sm:text-4xl lg:text-[2.75rem]">
        {words.map((word, index) => {
          const start = index / totalWords;
          const end = Math.min(1, (index + 1) / totalWords);
          const cleanWord = word.replace(/[.,!?;:]+$/g, "").toLowerCase();
          const isHighlighted = normalizedHighlights.has(cleanWord);

          return (
            <RevealWord
              key={`${word}-${index}`}
              word={word}
              progress={scrollYProgress}
              range={[start, end]}
              isHighlighted={isHighlighted}
              prefersReducedMotion={prefersReducedMotion}
            />
          );
        })}
      </p>
    </div>
  );
}
