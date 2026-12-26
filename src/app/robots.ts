import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/content/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app", "/portal", "/api", "/admin"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
