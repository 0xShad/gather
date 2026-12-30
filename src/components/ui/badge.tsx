import * as React from "react";
import { cn } from "@/lib/utils";

type Tone = "slate" | "indigo" | "emerald" | "amber" | "red";
const tones: Record<Tone, string> = {
  slate: "bg-slate-100 text-slate-700",
  indigo: "bg-indigo-100 text-indigo-700",
  emerald: "bg-emerald-100 text-emerald-700",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-700",
};

export function Badge({
  tone = "slate",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        tones[tone],
        className
      )}
      {...props}
    />
  );
}

export const ROLE_LABELS = {
  OWNER: "Owner",
  ADMIN: "Admin",
  ORGANIZER: "Organizer",
  CHECKIN_STAFF: "Check-in staff",
} as const;

const roleTone: Record<string, Tone> = {
  OWNER: "indigo",
  ADMIN: "emerald",
  ORGANIZER: "amber",
  CHECKIN_STAFF: "slate",
};

export function RoleBadge({ role }: { role: string }) {
  const label = (ROLE_LABELS as Record<string, string>)[role] ?? role;
  return <Badge tone={roleTone[role] ?? "slate"}>{label}</Badge>;
}
