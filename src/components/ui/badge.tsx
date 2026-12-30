import * as React from "react";
import { cn } from "@/lib/utils";

export type SemanticStatus = "neutral" | "info" | "positive" | "warning" | "danger";
export type LegacyTone = "slate" | "indigo" | "emerald" | "amber" | "red";
export type Tone = SemanticStatus | LegacyTone;

const statusMap: Record<Tone, SemanticStatus> = {
  neutral: "neutral",
  info: "info",
  positive: "positive",
  warning: "warning",
  danger: "danger",
  slate: "neutral",
  indigo: "info",
  emerald: "positive",
  amber: "warning",
  red: "danger",
};

const statusClasses: Record<SemanticStatus, string> = {
  neutral:
    "bg-[var(--status-neutral-soft)] text-[var(--status-neutral)] border-[var(--status-neutral-border)]",
  info: "bg-[var(--status-info-soft)] text-[var(--status-info)] border-[var(--status-info-border)]",
  positive:
    "bg-[var(--status-positive-soft)] text-[var(--status-positive)] border-[var(--status-positive-border)]",
  warning:
    "bg-[var(--status-warning-soft)] text-[var(--status-warning)] border-[var(--status-warning-border)]",
  danger:
    "bg-[var(--status-danger-soft)] text-[var(--status-danger)] border-[var(--status-danger-border)]",
};

const dotClasses: Record<SemanticStatus, string> = {
  neutral: "bg-[var(--status-neutral)]",
  info: "bg-[var(--status-info)]",
  positive: "bg-[var(--status-positive)]",
  warning: "bg-[var(--status-warning)]",
  danger: "bg-[var(--status-danger)]",
};

export function Badge({
  tone = "neutral",
  dot = false,
  count,
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  tone?: Tone;
  dot?: boolean;
  count?: number | string;
}) {
  const semantic = statusMap[tone] ?? "neutral";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] leading-none font-semibold",
        statusClasses[semantic],
        className
      )}
      {...props}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotClasses[semantic])}
        />
      ) : null}
      {children}
      {count !== undefined ? (
        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--surface-elevated)] px-1 font-mono text-[10px] font-semibold text-[var(--ink-secondary)] tabular-nums">
          {count}
        </span>
      ) : null}
    </span>
  );
}

export const ROLE_LABELS = {
  OWNER: "Owner",
  ADMIN: "Admin",
  ORGANIZER: "Organizer",
  CHECKIN_STAFF: "Check-in staff",
} as const;

const roleTone: Record<string, SemanticStatus> = {
  OWNER: "info",
  ADMIN: "positive",
  ORGANIZER: "warning",
  CHECKIN_STAFF: "neutral",
};

export function RoleBadge({ role }: { role: string }) {
  const label = (ROLE_LABELS as Record<string, string>)[role] ?? role;
  return (
    <Badge tone={roleTone[role] ?? "neutral"} dot>
      {label}
    </Badge>
  );
}
