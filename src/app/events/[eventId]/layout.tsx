import type { Metadata } from "next";
import { getEventById } from "@/server/modules/events/service";

const FALLBACK_METADATA: Metadata = {
  title: "Gather Event",
  description: "Discover and register for events on Gather.",
};

function summarizeDescription(description: string | null | undefined, fallback: string): string {
  const cleaned = description?.replace(/\s+/g, " ").trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= 160) return cleaned;
  return `${cleaned.slice(0, 157).trimEnd()}...`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ eventId: string }>;
}): Promise<Metadata> {
  try {
    const { eventId } = await params;
    const event = await getEventById(eventId);
    const title = event.title;
    const url = `/events/${eventId}`;
    const cover = (event as { coverImageUrl?: string | null }).coverImageUrl;
    const image = cover || "/mockups/macbook-dashboard.webp";
    const description = summarizeDescription(
      event.description,
      `Register for ${event.title} on Gather.`
    );

    return {
      title,
      description,
      alternates: { canonical: url },
      openGraph: {
        title: event.title,
        description,
        type: "website",
        url,
        images: [{ url: image, alt: event.title }],
      },
      twitter: {
        card: "summary_large_image",
        title: event.title,
        description,
        images: [image],
      },
    };
  } catch {
    return FALLBACK_METADATA;
  }
}

export default function EventDetailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
