"use client";

import { useState, type ChangeEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiAction } from "@/hooks/use-api-action";
import { vendorsText } from "@/lib/i18n/vendors";
import { importColumns } from "@/lib/vendors/rules";

const t = vendorsText.vendors;
type Report = { created: number; rejected: { line: number; name: string; reason: string }[] };

export function ImportDialog() {
  const { run, pending } = useApiAction();
  const [report, setReport] = useState<Report>();

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setReport(undefined);
    setReport(await run<Report>("/api/vendors/import", { csv: await file.text() }));
  }

  return (
    <Dialog onOpenChange={() => setReport(undefined)}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {t.import}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t.import}</DialogTitle>
          <DialogDescription>{t.importHint}</DialogDescription>
        </DialogHeader>
        <a
          className="text-sm underline underline-offset-4"
          download="vendors-template.csv"
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(importColumns.join(","))}`}
        >
          {t.template}
        </a>
        <div className="space-y-1.5">
          <Label htmlFor="vendor-csv">{t.importFile}</Label>
          <Input
            id="vendor-csv"
            type="file"
            accept=".csv,text/csv"
            disabled={pending}
            onChange={upload}
          />
        </div>
        {report ? (
          <div role="status" className="space-y-2 text-sm">
            <p>
              {report.created} {t.imported}.
            </p>
            {report.rejected.length ? (
              <>
                <p className="font-medium">{t.skipped}</p>
                <ul className="list-disc pl-5 text-muted-foreground">
                  {report.rejected.map((row) => (
                    <li key={row.line}>
                      {t.line} {row.line}
                      {row.name ? ` (${row.name})` : ""}: {row.reason}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
