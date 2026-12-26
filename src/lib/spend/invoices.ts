import "server-only";

import { fetchAll } from "@/lib/analytics/queries";
import { firstOfMonth } from "@/lib/analytics/spend";
import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { convert } from "@/lib/domain/money";
import type { Ctx } from "@/lib/tenancy/context";

import { invoiceStatus, isCovered, isDuplicate, rateFor } from "./rules";
import type { InvoiceInput } from "./schemas";

export async function loadRates(ctx: Ctx) {
  return fetchAll((a, b) => ctx.sys().from("exchange_rates").select("currency, rate_to_base, rate_date").eq("workspace_id", ctx.workspace.id).order("rate_date").order("id").range(a, b));
}

export function requireRate(rates: Awaited<ReturnType<typeof loadRates>>, currency: string, base: string, date: string) {
  const found = rateFor(rates, currency, base, date);
  if (!found) throw new ApiError(400, "no_rate", `There is no ${currency} exchange rate on or before ${date}. Add one under Budgets first.`);
  return found;
}

/**
 * The one path for manual, CSV and simulated invoices: converts to base currency, flags, stores, and posts
 * spend. Suspected duplicates are not counted as spend until someone clears them.
 */
export async function recordInvoices(ctx: Ctx, inputs: InvoiceInput[], source: "manual" | "import" | "simulation") {
  if (!inputs.length) return [];
  const db = ctx.sys();
  const ws = ctx.workspace.id;
  const now = today(ctx.workspace.timezone);
  const [rates, vendors, contracts, orders, existing] = await Promise.all([
    loadRates(ctx),
    fetchAll((a, b) => db.from("vendors").select("id, category, department_id").eq("workspace_id", ws).order("id").range(a, b)),
    fetchAll((a, b) => db.from("contracts").select("vendor_id, status, effective_date, end_date").eq("workspace_id", ws).order("id").range(a, b)),
    fetchAll((a, b) => db.from("purchase_orders").select("id, vendor_id, department_id, status, base_total").eq("workspace_id", ws).order("id").range(a, b)),
    fetchAll((a, b) => db.from("invoices").select("vendor_id, po_id, number, amount, currency, invoice_date, base_amount").eq("workspace_id", ws).order("id").range(a, b)),
  ]);

  const seen = existing.map((i) => ({ ...i, amount: Number(i.amount), base_amount: Number(i.base_amount) }));
  const prepared = inputs.map((input) => {
    const vendor = vendors.find((v) => v.id === input.vendorId);
    if (!vendor) throw new ApiError(404, "not_found", "Vendor not found.");
    const order = input.poId ? orders.find((o) => o.id === input.poId) : undefined;
    if (input.poId && order?.vendor_id !== vendor.id) throw new ApiError(400, "wrong_order", "That purchase order belongs to another vendor.");
    if (input.invoiceDate > now) throw new ApiError(400, "future_date", `Invoice ${input.number} is dated in the future.`);
    const fx = requireRate(rates, input.currency, ctx.workspace.base_currency, input.invoiceDate);
    const row = {
      workspace_id: ws, vendor_id: vendor.id, po_id: order?.id ?? null, number: input.number, amount: input.amount,
      currency: input.currency, fx_rate: fx.rate, fx_date: fx.date, base_amount: convert(input.amount, fx.rate), invoice_date: input.invoiceDate, source,
    };
    const duplicate = isDuplicate(row, seen);
    const offContract = !(order?.status === "approved") && !isCovered(contracts, vendor.id, input.invoiceDate);
    const invoiced = order ? seen.filter((i) => i.po_id === order.id).reduce((sum, i) => sum + i.base_amount, 0) : 0;
    const overOrder = Boolean(order) && (order!.status !== "approved" || invoiced + row.base_amount > Number(order!.base_total) + 0.005);
    seen.push(row);
    return {
      invoice: { ...row, duplicate_suspected: duplicate, off_contract: offContract, status: invoiceStatus({ duplicate, offContract, overOrder, hasOrder: Boolean(order) }) },
      spend: duplicate ? null : {
        workspace_id: ws, vendor_id: vendor.id, department_id: order?.department_id ?? vendor.department_id, category: vendor.category,
        period: firstOfMonth(input.invoiceDate), amount: row.base_amount, source: source === "simulation" ? "simulation" : "invoice",
      },
    };
  });

  const created = await must(db.from("invoices").insert(prepared.map((p) => p.invoice)).select("id, status, duplicate_suspected"));
  const spend = prepared.flatMap((p) => (p.spend ? [p.spend] : []));
  if (spend.length) {
    const { error } = await db.from("spend_records").insert(spend);
    if (error) {
      const ids = created.map((c) => c.id);
      const undo = await db.from("invoices").delete().eq("workspace_id", ws).in("id", ids);
      // Logged, not thrown: the spend error below is the one the caller must see.
      if (undo.error) console.error(`Invoices left without spend records: ${ids.join(", ")}: ${undo.error.message}`);
      throw new Error(`Spend could not be posted: ${error.message}`);
    }
  }
  return created;
}

export const summarise = (created: { status: string; duplicate_suspected: boolean }[]) => {
  const flagged = created.filter((c) => c.status === "flagged").length;
  const duplicates = created.filter((c) => c.duplicate_suspected).length;
  return `${created.length} invoice${created.length === 1 ? "" : "s"} recorded` +
    (flagged ? `, ${flagged} flagged` : "") + (duplicates ? ` (${duplicates} possible duplicate${duplicates === 1 ? "" : "s"}, not counted as spend)` : "") + ".";
};

/** A person has checked a suspected duplicate and says it is real: it now counts as spend. */
export async function clearDuplicate(ctx: Ctx, invoiceId: string) {
  const db = ctx.sys({ reason: "Checked: not a duplicate" });
  const ws = ctx.workspace.id;
  const found = await must(db.from("invoices").select("vendor_id, off_contract, po_id, base_amount").eq("id", invoiceId).eq("workspace_id", ws).single());
  const vendor = await must(db.from("vendors").select("category, department_id").eq("id", found.vendor_id).eq("workspace_id", ws).single());
  let order: { status: string; base_total: number; department_id: string | null } | undefined;
  let overOrder = false;
  if (found.po_id) {
    order = await must(db.from("purchase_orders").select("status, base_total, department_id").eq("id", found.po_id).eq("workspace_id", ws).single());
    const counted = await must(db.from("invoices").select("base_amount").eq("workspace_id", ws).eq("po_id", found.po_id).eq("duplicate_suspected", false).neq("id", invoiceId));
    const invoiced = counted.reduce((sum, i) => sum + Number(i.base_amount), Number(found.base_amount));
    overOrder = order.status === "pending_approval" || order.status === "rejected" || invoiced > Number(order.base_total) + 0.005;
  }
  const status = invoiceStatus({ duplicate: false, offContract: found.off_contract, overOrder, hasOrder: Boolean(order) });
  // The condition makes a second click a no-op, so spend is posted once.
  const [invoice] = await must(db.from("invoices").update({ duplicate_suspected: false, status }).eq("id", invoiceId).eq("workspace_id", ws)
    .eq("duplicate_suspected", true).select("*"));
  if (!invoice) throw new ApiError(409, "already_cleared", "This invoice is not waiting on a duplicate check.");
  const { error } = await db.from("spend_records").insert({
    workspace_id: ws, vendor_id: invoice.vendor_id, department_id: order?.department_id ?? vendor.department_id, category: vendor.category,
    period: firstOfMonth(invoice.invoice_date), amount: invoice.base_amount, source: invoice.source === "simulation" ? "simulation" : "invoice",
  });
  if (error) {
    const undo = await db.from("invoices").update({ duplicate_suspected: true, status: "flagged" }).eq("id", invoiceId).eq("workspace_id", ws);
    if (undo.error) console.error(`Invoice ${invoiceId} was cleared but has no spend record: ${undo.error.message}`);
    throw new Error(`Spend could not be posted: ${error.message}`);
  }
}
