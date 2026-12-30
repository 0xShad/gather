import { Globe, Lock } from "iconoir-react";
import { Badge, type SemanticStatus } from "@/components/ui/badge";
import type { EventStatus, EventVisibility } from "@/lib/events-client";

const statusConfig: Record<EventStatus, { label: string; tone: SemanticStatus }> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PUBLISHED: { label: "Published", tone: "positive" },
  CANCELED: { label: "Cancelled", tone: "danger" },
  COMPLETED: { label: "Completed", tone: "info" },
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  const cfg = statusConfig[status] ?? { label: status, tone: "neutral" as const };
  return (
    <Badge tone={cfg.tone} dot>
      {cfg.label}
    </Badge>
  );
}

export function EventVisibilityBadge({ visibility }: { visibility: EventVisibility }) {
  const isPublic = visibility === "PUBLIC";
  const Icon = isPublic ? Globe : Lock;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs leading-none font-medium text-[var(--ink-muted)]">
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
      <span>{isPublic ? "Public" : "Unlisted"}</span>
    </span>
  );
}
