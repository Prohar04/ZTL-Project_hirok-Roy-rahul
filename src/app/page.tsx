import Link from "next/link";

import { FactTable } from "@/components/docs/fact-table";
import { ScoreLedger } from "@/components/marketing/score-ledger";
import { SiteShell } from "@/components/marketing/site-shell";
import { Button } from "@/components/ui/button";
import { features, lifecycle, pricing, useCases } from "@/lib/content/landing";

export default function Home() {
  return (
    <SiteShell>
      <section
        aria-labelledby="hero-title"
        className="grid items-start gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:py-20"
      >
        <div>
          <h1
            id="hero-title"
            className="font-heading text-5xl leading-[1.05] text-balance sm:text-6xl lg:text-7xl"
          >
            Every supplier decision, with its evidence attached.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            VendorOS takes a vendor from first request to offboarding. AI reads the documents,
            drafts the assessment and watches the dates. A named person makes each decision, and the
            record shows what they saw.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="h-11 px-5 text-base">
              <Link href="/app">Open your demo workspace</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 px-5 text-base">
              <Link href="/demo-user">Follow the guided demo</Link>
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            No sign-up. Your workspace stays with this browser and holds synthetic data. Clearing
            browser data loses it.
          </p>
        </div>
        <ScoreLedger />
      </section>

      <section aria-labelledby="lifecycle-title" className="border-t py-14">
        <h2 id="lifecycle-title" className="font-heading text-4xl">
          One record from request to exit
        </h2>
        <ol className="mt-8 ml-4 max-w-3xl">
          {lifecycle.map((item, i) => (
            <li key={item.step} className="relative border-l border-primary/30 py-3 pl-8">
              <span
                aria-hidden
                className="absolute top-3 -left-3.5 flex size-7 items-center justify-center rounded-full border border-primary bg-background text-sm text-primary tabular-nums"
              >
                {i + 1}
              </span>
              <h3 className="font-heading text-2xl">{item.step}</h3>
              <p className="text-muted-foreground">{item.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="features-title" className="border-t py-14">
        <h2 id="features-title" className="font-heading text-4xl">
          What it does
        </h2>
        <dl className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
          {features.map((feature) => (
            <div key={feature.name}>
              <dt className="font-heading text-2xl">{feature.name}</dt>
              <dd className="mt-1 max-w-prose leading-relaxed text-muted-foreground">
                {feature.text}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="uses-title" className="border-t py-14">
        <h2 id="uses-title" className="font-heading text-4xl">
          Who it is for
        </h2>
        <ul className="mt-6 divide-y border-y">
          {useCases.map((use) => (
            <li key={use.who} className="grid gap-1 py-4 sm:grid-cols-[14rem_1fr]">
              <h3 className="font-semibold">{use.who}</h3>
              <p className="text-muted-foreground">{use.job}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="pricing-title" className="border-t py-14">
        <h2 id="pricing-title" className="font-heading text-4xl">
          Pricing
        </h2>
        <p className="mt-3 mb-6 max-w-2xl">
          These prices are illustrative and <strong>not yet billable</strong>. There is no checkout,
          no payment details are collected and only the demo exists today.
        </p>
        <FactTable
          caption="Illustrative plans"
          head={["Plan", "Price", "Meant for", "Would include"]}
          rows={pricing.map((p) => [p.plan, p.price, p.for, p.includes])}
        />
      </section>

      <section aria-labelledby="start-title" className="border-t py-14">
        <h2 id="start-title" className="font-heading text-4xl">
          See it with data in it
        </h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Your workspace starts as a mid-size company with vendors, contracts, assessments and a
          year of spend. Every action saves, and you can reset it.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/app">Open your demo workspace</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/demo-admin">Try the admin demo</Link>
          </Button>
        </div>
      </section>
    </SiteShell>
  );
}
