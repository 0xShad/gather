"use client";

import { motion, useReducedMotion } from "motion/react";

interface CursorSpec {
  id: string;
  label: string;
  color: string;
  positionClassName: string;
  xPath: number[];
  yPath: number[];
  duration: number;
}

const CURSORS: readonly CursorSpec[] = [
  {
    id: "shadrack",
    label: "Shadrack",
    color: "#ea580c",
    positionClassName: "-top-7 -left-4 sm:-left-10",
    xPath: [0, 72, 124, 38, 0],
    yPath: [0, -10, 14, 6, 0],
    duration: 6.8,
  },
  {
    id: "dex",
    label: "Dex",
    color: "#4f46e5",
    positionClassName: "-top-6 -right-2 sm:-right-10",
    xPath: [0, -68, -112, -30, 0],
    yPath: [0, 16, -8, 12, 0],
    duration: 7.6,
  },
  {
    id: "dog",
    label: "Dog",
    color: "#059669",
    positionClassName: "-bottom-6 left-[28%] sm:left-[34%]",
    xPath: [0, 84, 24, -56, 0],
    yPath: [0, -12, 8, -6, 0],
    duration: 7.2,
  },
] as const;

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

export function LiveMultiCursor() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 hidden select-none sm:block"
    >
      {CURSORS.map((cursor) => (
        <motion.div
          key={cursor.id}
          className={`absolute ${cursor.positionClassName}`}
          initial={{ x: 0, y: 0 }}
          animate={
            prefersReducedMotion
              ? { x: 0, y: 0 }
              : {
                  x: cursor.xPath,
                  y: cursor.yPath,
                }
          }
          transition={
            prefersReducedMotion
              ? undefined
              : {
                  duration: cursor.duration,
                  times: [0, 0.25, 0.55, 0.8, 1],
                  repeat: Infinity,
                  repeatType: "loop",
                  ease: "easeInOut",
                }
          }
        >
          <div className="relative">
            <CursorPointerSvg color={cursor.color} />
            <span
              style={{ backgroundColor: cursor.color }}
              className="ml-3.5 -mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] leading-tight font-semibold tracking-[-0.01em] text-white shadow-[0_4px_12px_rgba(0,0,0,0.16)]"
            >
              {cursor.label}
            </span>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
