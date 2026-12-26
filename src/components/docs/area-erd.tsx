import type { Table } from "@/lib/content/schema";

const ROW = 30;

/** One domain's foreign keys as a two-column diagram. Workspace ownership is left out: every table has it. */
export function AreaErd({ area, tables }: { area: string; tables: Table[] }) {
  const edges = tables.flatMap((table) =>
    table.columns
      .filter((c) => c.references && c.name !== "workspace_id")
      .map((c) => ({ from: table.name, column: c.name, to: c.references! })),
  );
  if (!edges.length) return null;

  const from = [...new Set(edges.map((e) => e.from))];
  const to = [...new Set(edges.map((e) => e.to))].sort();
  const height = Math.max(from.length, to.length) * ROW + 4;
  const node = (name: string, x: number, i: number) => (
    <g key={`${x}-${name}`}>
      <rect
        x={x}
        y={i * ROW + 4}
        width={220}
        height={22}
        rx={3}
        className="fill-card stroke-border"
      />
      <text x={x + 8} y={i * ROW + 19} className="fill-foreground font-mono text-xs">
        {name}
      </text>
    </g>
  );

  return (
    <div className="overflow-x-auto" role="group" aria-label={`${area} relationships`} tabIndex={0}>
      <svg
        viewBox={`0 0 600 ${height}`}
        width={600}
        height={height}
        role="img"
        aria-label={`Foreign keys of the ${area} tables. The dictionary below lists each one.`}
      >
        {edges.map((e) => (
          <path
            key={`${e.from}.${e.column}`}
            d={`M221 ${from.indexOf(e.from) * ROW + 15} C 300 ${from.indexOf(e.from) * ROW + 15}, 300 ${to.indexOf(e.to) * ROW + 15}, 379 ${to.indexOf(e.to) * ROW + 15}`}
            className="fill-none stroke-primary/50"
          >
            <title>{`${e.from}.${e.column} references ${e.to}`}</title>
          </path>
        ))}
        {from.map((name, i) => node(name, 1, i))}
        {to.map((name, i) => node(name, 379, i))}
      </svg>
    </div>
  );
}
