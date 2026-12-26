import type { Metadata } from "next";

import { PitchDeck } from "@/components/marketing/pitch-deck";
import { SiteShell } from "@/components/marketing/site-shell";

export const metadata: Metadata = { title: "Pitch deck" };

export default function PitchDeckPage() {
  return (
    <SiteShell>
      <div className="mx-auto max-w-4xl py-8">
        <h1 className="font-heading text-2xl">VendorOS pitch deck</h1>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          Use the arrow keys, Home and End, or the buttons.
        </p>
        <PitchDeck />
      </div>
    </SiteShell>
  );
}
