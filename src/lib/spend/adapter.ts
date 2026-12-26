import "server-only";

import { fetchAll } from "@/lib/analytics/queries";
import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import type { Ctx } from "@/lib/tenancy/context";

import { loadRates, recordInvoices } from "./invoices";
import { monthlyFee, rateFor } from "./rules";

/*
 * SIMULATED spend system. No external service is contacted: records are generated here, with deterministic
 * numbers so that running an import twice adds nothing.
 */

async function connected(ctx: Ctx) {
  const { data, error } = await ctx.sys().from("integration_accounts").select("mode").eq("workspace_id", ctx.workspace.id).eq("adapter", "spend").maybeSingle();
  if (error) throw new Error(`Could not read the integration: ${error.message}`);
  if (data?.mode === "disconnected") throw new ApiError(409, "disconnected", "The spend integration is disconnected. Reconnect it under Integrations.");
}

const healthy = (ctx: Ctx) =>
  must(ctx.sys().from("integration_accounts").upsert(
    { workspace_id: ctx.workspace.id, adapter: "spend", last_health_at: new Date().toISOString(), last_error: null },
    { onConflict: "workspace_id,adapter" },
  ));

const supplierFile = [
  { name: "Bluefern Facilities", domain: "bluefern.example", category: "Facilities", description: "Office cleaning and maintenance." },
  { name: "Quillstone Print Co", domain: "quillstone.example", category: "Marketing", description: "Printed materials." },
];

/** Adds suppliers the spend system knows and the workspace does not. They still need onboarding. */
export async function importVendors(ctx: Ctx) {
  await connected(ctx);
  const db = ctx.sys();
  const known = await fetchAll((a, b) => db.from("vendors").select("domain, name").eq("workspace_id", ctx.workspace.id).order("id").range(a, b));
  const missing = supplierFile.filter((s) => !known.some((v) => v.domain === s.domain || v.name === s.name));
  if (missing.length) {
    await must(db.from("vendors").insert(missing.map((s) => ({
      ...s, workspace_id: ctx.workspace.id, status: "requested",
      description: `${s.description} Imported from the simulated spend system; not yet assessed.`,
    }))));
  }
  await healthy(ctx);
  return missing.length;
}

/** This month's invoice for up to ten active contracts, as the spend system would report them. */
export async function importInvoices(ctx: Ctx) {
  await connected(ctx);
  const db = ctx.sys();
  const ws = ctx.workspace.id;
  const now = today(ctx.workspace.timezone);
  const period = `${now.slice(0, 7)}-01`;
  const [contracts, rates, existing, posted] = await Promise.all([
    must(db.from("contracts").select("id, vendor_id, value, currency").eq("workspace_id", ws).eq("status", "active").gt("value", 0).order("id")),
    loadRates(ctx),
    fetchAll((a, b) => db.from("invoices").select("number").eq("workspace_id", ws).order("id").range(a, b)),
    fetchAll((a, b) => db.from("spend_records").select("vendor_id").eq("workspace_id", ws).eq("period", period).order("id").range(a, b)),
  ]);
  const numbers = new Set(existing.map((i) => i.number));
  // A vendor with spend already recorded this month would be counted twice.
  const billed = new Set(posted.map((p) => p.vendor_id));
  const inputs = contracts.flatMap((c) => {
    const number = `SIM-${now.slice(0, 7).replace("-", "")}-${c.id.slice(-8).toUpperCase()}`;
    if (billed.has(c.vendor_id) || numbers.has(number) || !rateFor(rates, c.currency, ctx.workspace.base_currency, period)) return [];
    return [{ vendorId: c.vendor_id, poId: null, number, amount: monthlyFee(Number(c.value)), currency: c.currency, invoiceDate: period }];
  }).slice(0, 10);
  const created = await recordInvoices(ctx, inputs, "simulation");
  await healthy(ctx);
  return created;
}

/** Closes approved orders that the invoices on file have fully used. */
export async function syncPurchaseOrders(ctx: Ctx) {
  await connected(ctx);
  const db = ctx.sys({ reason: "Fully invoiced (simulated spend system sync)" });
  const ws = ctx.workspace.id;
  const [orders, invoices] = await Promise.all([
    fetchAll((a, b) => db.from("purchase_orders").select("id, base_total").eq("workspace_id", ws).eq("status", "approved").order("id").range(a, b)),
    fetchAll((a, b) => db.from("invoices").select("po_id, base_amount").eq("workspace_id", ws).eq("duplicate_suspected", false).not("po_id", "is", null).order("id").range(a, b)),
  ]);
  const used = orders.filter((o) => invoices.filter((i) => i.po_id === o.id).reduce((sum, i) => sum + Number(i.base_amount), 0) >= Number(o.base_total) - 0.005);
  if (used.length) await must(db.from("purchase_orders").update({ status: "closed" }).eq("workspace_id", ws).in("id", used.map((o) => o.id)));
  await healthy(ctx);
  return { checked: orders.length, closed: used.length };
}
