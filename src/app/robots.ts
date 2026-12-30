import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/events"],
        disallow: ["/orgs", "/onboarding", "/me", "/api", "/invitations"],
      },
    ],
  };
}
