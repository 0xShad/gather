import { Badge } from "@/components/ui/badge";
import type { EventStatus, EventVisibility } from "@/lib/events-client";

const statusConfig: Record<
  EventStatus,
  { label: string; tone: "slate" | "indigo" | "emerald" | "amber" | "red" }
> = {
  DRAFT: { label: "Draft", tone: "slate" },
  PUBLISHED: { label: "Published", tone: "emerald" },
  CANCELLED: { label: "Cancelled", tone: "red" },
  COMPLETED: { label: "Completed", tone: "indigo" },
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  const cfg = statusConfig[status] ?? { label: status, tone: "slate" as const };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

export function EventVisibilityBadge({ visibility }: { visibility: EventVisibility }) {
  return (
    <Badge tone={visibility === "PUBLIC" ? "indigo" : "amber"}>
      {visibility === "PUBLIC" ? "Public" : "Unlisted"}
    </Badge>
  );
}
