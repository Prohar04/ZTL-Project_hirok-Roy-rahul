import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { publicRoutes } from "@/lib/content/site";

test.each(publicRoutes)("%s renders with exactly one h1 and no login link", async (route) => {
  // A dynamic import variable cannot contain "/", so the root page is imported by name.
  const page = (await (route === "/" ? import("../../src/app/page") : import(`../../src/app/${route.slice(1)}/page.tsx`))) as {
    default: ComponentType;
  };
  const html = renderToStaticMarkup(createElement(page.default));
  expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  expect(html).not.toMatch(/href="\/(login|signup)"/);
});
