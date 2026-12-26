const box = "bg-card rounded-sm border p-3 text-sm";

function Layer({
  title,
  note,
  items,
}: {
  title: string;
  note: string;
  items: [name: string, detail: string][];
}) {
  return (
    <div className="rounded-sm border border-t-4 border-primary p-3">
      <p className="font-semibold">{title}</p>
      <p className="mb-3 text-sm text-muted-foreground">{note}</p>
      <ul className="grid list-none! gap-2 pl-0! sm:grid-cols-3">
        {items.map(([name, detail]) => (
          <li key={name} className={box}>
            <span className="block font-medium">{name}</span>
            <span className="text-muted-foreground">{detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const Connector = ({ label }: { label: string }) => (
  <p className="ml-6 border-l-2 border-primary/40 py-2 pl-3 text-sm text-muted-foreground">
    {label}
  </p>
);

/** The system as three layers, top to bottom in the direction of a request. */
export function SystemDiagram() {
  return (
    <figure aria-label="System diagram">
      <Layer
        title="Browsers"
        note="Untrusted"
        items={[
          ["Public site", "Static pages"],
          ["Buyer workspace", "/app, anonymous session"],
          ["Vendor portal", "/portal, link token only"],
        ]}
      />
      <Connector label="HTTPS. The session cookie is refreshed by the proxy on each request." />
      <Layer
        title="Next.js on Vercel (region dub1)"
        note="Holds the server keys; no local disk and no long-running workers"
        items={[
          ["Server Components", "Read as the acting staff role"],
          ["Route Handlers", "Authorise, validate, write"],
          ["Daily cron", "Date checks, purge, waiting jobs"],
        ]}
      />
      <Connector label="Every server request carries the app key that write policies require." />
      <Layer
        title="Supabase"
        note="The source of truth"
        items={[
          ["Auth", "Anonymous sign-ins"],
          ["PostgreSQL", "Row Level Security, triggers, transactions"],
          ["Storage and Realtime", "Private bucket, notification feed"],
        ]}
      />
      <Connector label="Server-side only, from Next.js." />
      <Layer
        title="Outside the system"
        note="The only real external service is the AI model"
        items={[
          ["AI provider", "Google Gemini or OpenAI, if configured"],
          ["Screening", "Simulated list"],
          ["Other adapters", "Simulation or disconnected"],
        ]}
      />
    </figure>
  );
}
