import type { MetadataRoute } from "next";
import { listPublicEvents } from "@/server/modules/events/service";

const MAX_EVENT_PAGES = 10;

async function getEventEntries(baseUrl: string): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  try {
    let cursor: string | undefined;
    for (let page = 0; page < MAX_EVENT_PAGES; page++) {
      const result = await listPublicEvents({ limit: 100, upcomingOnly: false, cursor });
      for (const event of result.items) {
        entries.push({
          url: `${baseUrl}/events/${event.id}`,
          lastModified: event.updatedAt,
          changeFrequency: "daily",
          priority: 0.7,
        });
      }
      if (!result.nextCursor) break;
      cursor = result.nextCursor;
    }
  } catch {
    // Database unavailable (e.g. build without DB): fall back to static entries only.
  }
  return entries;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const eventEntries = await getEventEntries(baseUrl);

  return [
    {
      url: `${baseUrl}/`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/events`,
      lastModified: new Date(),
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/eula`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    ...eventEntries,
  ];
}
