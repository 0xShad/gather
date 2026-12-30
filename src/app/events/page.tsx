import { PublicEventsExplorer } from "@/components/events/public-events-explorer";
import { toSerializableEventItem } from "@/lib/event-serialization";
import { getCachedPublicEvents } from "@/server/modules/events/cache";

export const revalidate = 60;

export default async function PublicEventsPage() {
  let initialEvents = [] as ReturnType<typeof toSerializableEventItem>[];
  let initialNextCursor: string | null = null;

  try {
    const page = await getCachedPublicEvents({ limit: 12, upcomingOnly: true });
    initialEvents = page.items.map(toSerializableEventItem);
    initialNextCursor = page.nextCursor;
  } catch {
    initialEvents = [];
    initialNextCursor = null;
  }

  return (
    <PublicEventsExplorer initialEvents={initialEvents} initialNextCursor={initialNextCursor} />
  );
}
