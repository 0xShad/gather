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
  return (
    <Badge tone={visibility === "PUBLIC" ? "info" : "warning"}>
      {visibility === "PUBLIC" ? "Public" : "Unlisted"}
    </Badge>
  );
}
