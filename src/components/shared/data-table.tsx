"use client";

import { ArrowDown, ArrowUp, Download, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch } from "@/lib/api/client";
import { toCsv } from "@/lib/domain/csv";
import { formatDate } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { en, label } from "@/lib/i18n/en";

import { RiskBadge, StatusBadge } from "./badges";
import { EmptyState } from "./section";

export type Column = {
  key: string;
  label: string;
  type?: "text" | "date" | "money" | "number" | "status" | "risk" | "code" | "bool";
  /** Adds a drop-down filter with the values present. */
  filter?: boolean;
  /** For money columns: the row key holding the currency code. */
  currencyKey?: string;
};
/** `href` makes the first column a link. */
export type Row = { id: string | number; href?: string; currency?: string; [key: string]: unknown };

function display(column: Column, row: Row) {
  const value = row[column.key];
  if (column.type === "risk") return <RiskBadge level={value as string} score={row.score as number | undefined} />;
  if (value === null || value === undefined || value === "") return <span className="text-muted-foreground">—</span>;
  if (column.type === "status") return <StatusBadge status={String(value)} />;
  if (column.type === "date") return formatDate(String(value));
  if (column.type === "money") return formatMoney(Number(value), (row[column.currencyKey ?? "currency"] as string) ?? "USD");
  if (column.type === "code") return label(String(value));
  if (column.type === "bool") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map((v) => label(String(v))).join(", ") || "—";
  return String(value);
}

const PAGE = 15;

/** Searchable, filterable, sortable, paginated table with CSV export and saved views. State lives in the URL. */
export function DataTable({ resource, columns, rows, emptyTitle = en.states.empty, emptyHint }: {
  resource: string; columns: Column[]; rows: Row[]; emptyTitle?: string; emptyHint?: string;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const [views, setViews] = useState<{ id: string; name: string; params: string }[]>([]);
  const [viewName, setViewName] = useState("");

  useEffect(() => {
    apiFetch<typeof views>(`/api/views?resource=${resource}`).then(setViews).catch(() => setViews([]));
  }, [resource]);

  function set(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    replace(`${pathname}?${next}`);
  }

  /** Drops the table's own settings; a page's other parameters, such as a date range, stay. */
  function clear() {
    const next = new URLSearchParams(params);
    for (const key of ["q", "sort", "page", ...filters.map((c) => c.key)]) next.delete(key);
    replace(`${pathname}?${next}`);
  }

  // The history API updates the URL without asking the server to render again.
  function replace(url: string) {
    window.history.replaceState(null, "", url);
  }

  const query = params.get("q")?.toLowerCase() ?? "";
  const sort = params.get("sort") ?? "";
  const filters = columns.filter((c) => c.filter);
  let visible = rows.filter(
    (row) =>
      filters.every((c) => !params.get(c.key) || String(row[c.key]) === params.get(c.key)) &&
      (!query || columns.some((c) => String(row[c.key] ?? "").toLowerCase().replaceAll("_", " ").includes(query))),
  );
  const [sortKey, direction] = sort.split(":");
  if (sortKey) {
    const column = columns.find((c) => c.key === sortKey);
    const value = (row: Row) => (column?.type === "risk" ? row.score : row[sortKey]) ?? "";
    visible = [...visible].sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      const order = !Number.isNaN(Number(x)) && !Number.isNaN(Number(y)) ? Number(x) - Number(y) : String(x).localeCompare(String(y));
      return direction === "desc" ? -order : order;
    });
  }
  const pages = Math.max(1, Math.ceil(visible.length / PAGE));
  const page = Math.min(pages, Number(params.get("page") ?? 1) || 1);

  function exportCsv() {
    const url = URL.createObjectURL(new Blob([toCsv(visible, columns)], { type: "text/csv" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: `${resource}.csv` });
    link.click();
    URL.revokeObjectURL(url);
  }

  async function saveView() {
    try {
      const view = await apiFetch<(typeof views)[number]>("/api/views", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource, name: viewName, params: params.toString() }),
      });
      setViews([...views, view]);
      setViewName("");
      toast.success("View saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the view.");
    }
  }

  async function removeView(id: string) {
    await apiFetch(`/api/views?id=${id}`, { method: "DELETE" }).catch(() => null);
    setViews(views.filter((v) => v.id !== id));
  }

  if (!rows.length) return <EmptyState title={emptyTitle} description={emptyHint} />;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label={en.actions.search} placeholder={`${en.actions.search}…`} className="w-full sm:w-64" defaultValue={params.get("q") ?? ""} onChange={(e) => set("q", e.target.value)} />
        {filters.map((column) => (
          <select key={column.key} aria-label={`Filter by ${column.label}`} className="border-input bg-background h-8 rounded-lg border px-2 text-sm" value={params.get(column.key) ?? ""} onChange={(e) => set(column.key, e.target.value)}>
            <option value="">{column.label}: all</option>
            {[...new Set(rows.map((r) => r[column.key]).filter(Boolean).map(String))].sort().map((value) => (
              <option key={value} value={value}>{label(value)}</option>
            ))}
          </select>
        ))}
        {params.size ? <Button variant="ghost" size="sm" onClick={clear}>{en.actions.clear}</Button> : null}
        <Button variant="outline" size="sm" className="ml-auto" onClick={exportCsv}>
          <Download aria-hidden /> {en.actions.export}
        </Button>
      </div>
      {views.length || params.size ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {views.map((view) => (
            <span key={view.id} className="flex items-center rounded-lg border">
              <Button variant="ghost" size="sm" onClick={() => replace(`${pathname}?${view.params}`)}>{view.name}</Button>
              <Button variant="ghost" size="icon-sm" aria-label={`Delete view ${view.name}`} onClick={() => removeView(view.id)}><Trash2 /></Button>
            </span>
          ))}
          {params.size ? (
            <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); saveView(); }}>
              <Input aria-label="View name" placeholder="View name" className="h-7 w-36" required maxLength={60} value={viewName} onChange={(e) => setViewName(e.target.value)} />
              <Button type="submit" variant="outline" size="sm">{en.actions.saveView}</Button>
            </form>
          ) : null}
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column.key} aria-sort={sortKey === column.key ? (direction === "desc" ? "descending" : "ascending") : "none"}>
                  <button type="button" className="flex items-center gap-1 whitespace-nowrap" onClick={() => set("sort", sort === `${column.key}:asc` ? `${column.key}:desc` : `${column.key}:asc`)}>
                    {column.label}
                    {sortKey === column.key ? direction === "desc" ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" /> : null}
                  </button>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.slice((page - 1) * PAGE, page * PAGE).map((row) => (
              <TableRow key={row.id}>
                {columns.map((column, index) => (
                  <TableCell key={column.key} className={column.type === "money" || column.type === "number" ? "tabular-nums" : index === 0 ? "font-medium whitespace-normal" : undefined}>
                    {index === 0 && row.href ? <Link href={row.href} className="underline-offset-4 hover:underline">{display(column, row)}</Link> : display(column, row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!visible.length ? <p className="text-muted-foreground p-6 text-center text-sm">{en.states.noMatches}</p> : null}
      </div>
      <div className="text-muted-foreground flex items-center justify-between text-xs">
        <span>{visible.length} of {rows.length} records</span>
        {pages > 1 ? (
          <span className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => set("page", String(page - 1))}>Previous</Button>
            Page {page} of {pages}
            <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => set("page", String(page + 1))}>Next</Button>
          </span>
        ) : null}
      </div>
    </div>
  );
}
