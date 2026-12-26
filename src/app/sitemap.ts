import type { MetadataRoute } from "next";

import { publicRoutes, siteUrl } from "@/lib/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes
    .filter((route) => route !== "/admin")
    .map((route) => ({ url: `${siteUrl}${route === "/" ? "" : route}` }));
}
