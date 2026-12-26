"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiAction } from "@/hooks/use-api-action";
import { formatMoney } from "@/lib/domain/money";
import { t } from "@/lib/i18n/analytics";

type Option = { id: string; name: string; vendorId?: string };
const select = "border-input bg-background h-9 w-full rounded-lg border px-2 text-sm";
const emptyLine = () => ({ key: crypto.randomUUID(), description: "", quantity: "1", unitPrice: "" });

/** Purchase intake: a header and any number of lines. */
export function PurchaseOrderForm({ vendors, contracts, departments, currencies }: {
  vendors: Option[]; contracts: Option[]; departments: Option[]; currencies: string[];
}) {
  const [open, setOpen] = useState(false);
  const [vendorId, setVendorId] = useState("");
  const [lines, setLines] = useState(() => [emptyLine()]);
  const [currency, setCurrency] = useState(currencies[0]);
  // Kept across retries so a resubmitted request cannot create a second order; renewed after success.
  const [key, setKey] = useState(() => crypto.randomUUID());
  const { run, pending } = useApiAction();
  const total = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0);
  const change = (index: number, field: "description" | "quantity" | "unitPrice", value: string) =>
    setLines(lines.map((l, i) => (i === index ? { ...l, [field]: value } : l)));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await run("/api/purchase-orders", {
      vendorId, contractId: form.get("contractId") || null, departmentId: form.get("departmentId") || null,
      description: form.get("description"), currency, idempotencyKey: key,
      items: lines.map((l) => ({ description: l.description, quantity: Number(l.quantity), unitPrice: Number(l.unitPrice) })),
    });
    if (result === undefined) return;
    setOpen(false);
    setVendorId("");
    setLines([emptyLine()]);
    setKey(crypto.randomUUID());
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm">{t.spend.newOrder}</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t.spend.newOrder}</DialogTitle>
          <DialogDescription>{t.spend.orderHelp}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="po-vendor">Vendor</Label>
              <select id="po-vendor" required className={select} value={vendorId} onChange={(e) => setVendorId(e.target.value)}>
                <option value="">Select…</option>
                {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="po-contract">Contract (optional)</Label>
              <select id="po-contract" name="contractId" className={select}>
                <option value="">None</option>
                {contracts.filter((c) => c.vendorId === vendorId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="po-department">Department</Label>
              <select id="po-department" name="departmentId" className={select}>
                <option value="">None</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="po-currency">Currency</Label>
              <select id="po-currency" className={select} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {currencies.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="po-description">What is being bought, and why</Label>
            <Input id="po-description" name="description" required maxLength={500} />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Lines</legend>
            {lines.map((line, index) => (
              <div key={line.key} className="flex flex-wrap gap-2">
                <Input aria-label={`Line ${index + 1} description`} placeholder="Description" className="min-w-40 flex-1" required maxLength={200} value={line.description} onChange={(e) => change(index, "description", e.target.value)} />
                <Input aria-label={`Line ${index + 1} quantity`} placeholder="Qty" type="number" min="0.01" step="0.01" required className="w-20" value={line.quantity} onChange={(e) => change(index, "quantity", e.target.value)} />
                <Input aria-label={`Line ${index + 1} unit price`} placeholder="Unit price" type="number" min="0" step="0.01" required className="w-32" value={line.unitPrice} onChange={(e) => change(index, "unitPrice", e.target.value)} />
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove line ${index + 1}`} disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, i) => i !== index))}><Trash2 /></Button>
              </div>
            ))}
            <div className="flex items-center justify-between">
              <Button type="button" variant="outline" size="sm" disabled={lines.length >= 50} onClick={() => setLines([...lines, emptyLine()])}><Plus aria-hidden /> Add line</Button>
              <p className="text-sm tabular-nums">Total {formatMoney(total, currency)}</p>
            </div>
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Working…" : "Send for approval"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
