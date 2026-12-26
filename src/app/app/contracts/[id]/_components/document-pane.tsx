import { EmptyState } from "@/components/shared/section";
import { locate } from "@/lib/contracts/cite";

/** The stored page text, with the cited quote marked. `#cite` scrolls to it. */
export function DocumentPane({ pages, page, quote }: { pages: string[]; page?: number | null; quote?: string | null }) {
  if (!pages.length) return <EmptyState title="No readable text" description="This version has no page text to show." />;
  return (
    <div tabIndex={0} role="region" aria-label="Document text" className="max-h-[75vh] space-y-4 overflow-y-auto rounded-lg border p-4">
      {pages.map((text, index) => {
        const hit = page === index + 1 && quote ? locate(text, quote) : null;
        return (
          <section key={index} aria-label={`Page ${index + 1}`}>
            <p className="text-muted-foreground mb-2 border-b pb-1 text-xs">Page {index + 1}</p>
            <p className="font-serif text-sm break-words whitespace-pre-wrap">
              {hit ? (
                <>
                  {text.slice(0, hit.start)}
                  <mark id="cite" className="bg-accent text-accent-foreground rounded-sm">{text.slice(hit.start, hit.end)}</mark>
                  {text.slice(hit.end)}
                </>
              ) : text}
            </p>
          </section>
        );
      })}
    </div>
  );
}
