import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // cacheComponents (on in the create-next-app template) is left off: it fails the build when a page
  // reads cookies() outside <Suspense>, which most Supabase-authenticated pages do. See docs/TECH_STACK.md.
  images: {
    // Public Supabase Storage files, for next/image
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
