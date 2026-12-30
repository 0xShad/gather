import * as React from "react";
import { Calendar, Crown, QrCode, ShieldCheck } from "iconoir-react";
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

const statusTextClasses: Record<SemanticStatus, string> = {
  neutral: "text-[var(--ink-secondary)]",
  info: "text-[var(--ink-secondary)]",
  positive: "text-[var(--ink-primary)]",
  warning: "text-[var(--status-warning)]",
  danger: "text-[var(--status-danger)]",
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
  dot = true,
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
        "inline-flex items-center gap-1.5 text-xs leading-none font-medium",
        statusTextClasses[semantic],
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
        <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">{count}</span>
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

type RoleIcon = React.ComponentType<React.SVGProps<SVGSVGElement>>;

const roleIcons: Record<string, RoleIcon> = {
  OWNER: Crown,
  ADMIN: ShieldCheck,
  ORGANIZER: Calendar,
  CHECKIN_STAFF: QrCode,
};

export function RoleBadge({ role, className }: { role: string; className?: string }) {
  const label = (ROLE_LABELS as Record<string, string>)[role] ?? role;
  const Icon = roleIcons[role];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[11px] leading-none font-medium tracking-[0.06em] text-[var(--ink-muted)] uppercase",
        className
      )}
    >
      {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" /> : null}
      <span>{label}</span>
    </span>
  );
}
