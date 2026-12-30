import { LandingPage } from "@/components/marketing/landing-page";
import { toSerializableEventItem } from "@/lib/event-serialization";
import { getCachedPublicEvents } from "@/server/modules/events/cache";

export const revalidate = 60;

export default async function HomePage() {
  let initialEvents = [] as ReturnType<typeof toSerializableEventItem>[];

  try {
    const page = await getCachedPublicEvents({ limit: 6, upcomingOnly: true });
    initialEvents = page.items.map(toSerializableEventItem);
  } catch {
    initialEvents = [];
  }

  return <LandingPage initialEvents={initialEvents} />;
}
