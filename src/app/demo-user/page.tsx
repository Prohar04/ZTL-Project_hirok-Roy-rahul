import type { Metadata } from "next";
import Link from "next/link";

import { Unverified } from "@/components/docs/unverified";
import { SiteShell } from "@/components/marketing/site-shell";
import { Button } from "@/components/ui/button";
import { scenarios } from "@/lib/demo/scenarios";

export const metadata: Metadata = { title: "Procurement demo" };

export default function DemoUserPage() {
  return (
    <SiteShell>
      <header className="max-w-3xl pt-12 pb-8">
        <h1 className="font-heading text-4xl sm:text-5xl">Guided procurement demo</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Ten things to try, using synthetic data. Opening any of them creates your private
          workspace, which takes a moment the first time. Everything saves, and you can reset it
          from the workspace. The screens and steps are still being checked.
          <Unverified />
        </p>
      </header>
      <ol className="border-t">
        {scenarios.map((scenario) => (
          <li
            key={scenario.id}
            className="grid gap-x-8 gap-y-3 border-b py-8 md:grid-cols-[4rem_1fr_auto]"
          >
            <p aria-hidden className="font-heading text-5xl leading-none text-primary">
              {scenario.id}
            </p>
            <div>
              <h2 className="font-heading text-2xl">{scenario.title}</h2>
              <ol className="mt-2 list-decimal pl-5 text-muted-foreground">
                {scenario.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            <Button asChild variant="outline" size="lg" className="justify-self-start">
              <Link href={scenario.href} prefetch={false}>
                Open {scenario.page}
              </Link>
            </Button>
          </li>
        ))}
      </ol>
    </SiteShell>
  );
}
