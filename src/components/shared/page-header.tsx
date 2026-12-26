import type { ReactNode } from "react";

/** The one `h1` of a page, with its actions. */
export function PageHeader({ title, description, eyebrow, children }: { title: string; description?: ReactNode; eyebrow?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
      <div className="min-w-0 space-y-1">
        {eyebrow ? <div className="text-muted-foreground text-xs font-medium tracking-widest uppercase">{eyebrow}</div> : null}
        <h1 className="font-heading text-3xl font-medium tracking-tight text-balance">{title}</h1>
        {description ? <p className="text-muted-foreground max-w-2xl text-sm">{description}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}
