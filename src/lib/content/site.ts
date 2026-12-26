/** Absolute base for the sitemap. Vercel sets the variable on its builds. */
export const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

/** Public routes and their link text. Also the source of the sitemap. */
export const headerLinks = [
  { href: "/demo-user", label: "Guided demo" },
  { href: "/architecture", label: "Architecture" },
  { href: "/security", label: "Security" },
  { href: "/presentation", label: "Presentation" },
];

export const footerGroups = [
  {
    title: "Try it",
    links: [
      { href: "/app", label: "Your workspace" },
      { href: "/demo-user", label: "Procurement demo" },
      { href: "/demo-admin", label: "Admin demo" },
      { href: "/admin", label: "Platform admin (synthetic)" },
    ],
  },
  {
    title: "How it works",
    links: [
      { href: "/architecture", label: "Architecture" },
      { href: "/data", label: "Data model" },
      { href: "/security", label: "Security" },
      { href: "/audit", label: "Audit and scoring" },
    ],
  },
  {
    title: "About",
    links: [
      { href: "/presentation", label: "Presentation" },
      { href: "/pitchdeck", label: "Pitch deck" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

export const publicRoutes = [
  "/",
  ...new Set(
    footerGroups.flatMap((g) => g.links.map((l) => l.href)).filter((href) => href !== "/app"),
  ),
];
