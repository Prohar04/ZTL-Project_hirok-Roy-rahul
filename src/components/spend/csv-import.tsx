"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApiAction } from "@/hooks/use-api-action";
import { t } from "@/lib/i18n/analytics";

export function CsvImport() {
  const [open, setOpen] = useState(false);
  const [csv, setCsv] = useState("");
  const { run, pending } = useApiAction();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if ((await run("/api/invoices/import", { csv })) === undefined) return;
    setOpen(false);
    setCsv("");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline">{t.spend.csvTitle}</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.spend.csvTitle}</DialogTitle>
          <DialogDescription>{t.spend.csvHelp}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="csv-file">CSV file</Label>
            <Input id="csv-file" type="file" accept=".csv,text/csv" onChange={async (e) => setCsv((await e.target.files?.[0]?.text()) ?? "")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="csv-text">Or paste the rows</Label>
            <Textarea id="csv-text" rows={6} required value={csv} onChange={(e) => setCsv(e.target.value)} className="font-mono text-xs" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending || !csv.trim()}>{pending ? "Working…" : "Import"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
