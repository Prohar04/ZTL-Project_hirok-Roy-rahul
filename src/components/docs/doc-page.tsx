import type { ReactNode } from "react";

import { SiteShell } from "@/components/marketing/site-shell";

export type DocSection = { id: string; title: string; body: ReactNode };

/** A long-form page: one h1, a contents list and anchored h2 sections. */
export function DocPage({
  title,
  lead,
  sections,
}: {
  title: string;
  lead: ReactNode;
  sections: DocSection[];
}) {
  return (
    <SiteShell>
      <header className="max-w-3xl pt-12 pb-8">
        <h1 className="font-heading text-4xl text-balance sm:text-5xl">{title}</h1>
        <div className="mt-4 text-lg leading-relaxed text-muted-foreground">{lead}</div>
      </header>
      <div className="grid gap-10 border-t pt-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label="On this page" className="lg:sticky lg:top-6 lg:self-start">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm lg:block lg:space-y-1.5">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 space-y-14">
          {sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              aria-labelledby={`${section.id}-title`}
              className="scroll-mt-6"
            >
              <h2 id={`${section.id}-title`} className="mb-4 font-heading text-3xl">
                {section.title}
              </h2>
              <div className="max-w-3xl space-y-4 leading-relaxed [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.85em] [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
                {section.body}
              </div>
            </section>
          ))}
        </div>
      </div>
    </SiteShell>
  );
}
