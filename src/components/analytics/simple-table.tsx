import Link from "next/link";
import type { ReactNode } from "react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";

import { CsvButton } from "./csv-button";

export type SimpleColumn = { key: string; label: string; type?: "money" | "date" | "percent" | "number" };
export type SimpleRow = Record<string, string | number | null> & { id: string; href?: string | null };

function show(column: SimpleColumn, value: string | number | null, currency: string): ReactNode {
  if (value === null || value === "") return <span className="text-muted-foreground">—</span>;
  if (column.type === "money") return formatMoney(Number(value), currency);
  if (column.type === "date") return formatDate(String(value));
  if (column.type === "percent") return `${Math.round(Number(value) * 100)}%`;
  return value;
}

/** A short, unfiltered table for figures. Use DataTable for long record lists. */
export function SimpleTable({ columns, rows, currency = "USD", csv, empty }: {
  columns: SimpleColumn[]; rows: SimpleRow[]; currency?: string; csv?: string; empty: string;
}) {
  if (!rows.length) return <p className="text-muted-foreground text-sm">{empty}</p>;
  return (
    <div className="space-y-2">
      <div className="max-h-96 overflow-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((c) => <TableHead key={c.key} className={c.type && c.type !== "date" ? "text-right" : undefined}>{c.label}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                {columns.map((column, index) => (
                  <TableCell key={column.key} className={column.type && column.type !== "date" ? "text-right tabular-nums" : "whitespace-normal"}>
                    {index === 0 && row.href ? <Link href={row.href} className="font-medium underline-offset-4 hover:underline">{show(column, row[column.key], currency)}</Link> : show(column, row[column.key], currency)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {csv ? <CsvButton name={csv} rows={rows} columns={columns} /> : null}
    </div>
  );
}
