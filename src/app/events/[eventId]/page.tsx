import { PublicEventDetailClient } from "@/components/events/public-event-detail-client";
import { toSerializableEventItem } from "@/lib/event-serialization";
import { getCachedPublicEventById } from "@/server/modules/events/cache";

export const revalidate = 60;

export default async function PublicEventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  let initialEvent = null;

  try {
    const dto = await getCachedPublicEventById(eventId);
    initialEvent = toSerializableEventItem(dto);
  } catch {
    initialEvent = null;
  }

  return <PublicEventDetailClient eventId={eventId} initialEvent={initialEvent} />;
}
