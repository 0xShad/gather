import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return {
    sitemap: `${base}/sitemap.xml`,
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/events"],
        disallow: ["/orgs", "/onboarding", "/me", "/api", "/invitations"],
      },
    ],
  };
}
