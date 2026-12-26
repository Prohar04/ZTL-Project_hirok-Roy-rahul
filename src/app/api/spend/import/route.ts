import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { importInvoices, importVendors, syncPurchaseOrders } from "@/lib/spend/adapter";
import { summarise } from "@/lib/spend/invoices";
import { requireContext } from "@/lib/tenancy/context";

/** Runs one operation of the SIMULATED spend system. */
export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("spend.manage");
  const { operation } = await parseJson(request, z.object({ operation: z.enum(["vendors", "invoices", "orders"]) }));
  if (operation === "vendors") {
    const added = await importVendors(ctx);
    return { message: added ? `Simulation: ${added} supplier${added === 1 ? "" : "s"} imported.` : "Simulation: no new suppliers." };
  }
  if (operation === "invoices") {
    const created = await importInvoices(ctx);
    return { message: created.length ? `Simulation: ${summarise(created)}` : "Simulation: nothing new to import this month." };
  }
  const { checked, closed } = await syncPurchaseOrders(ctx);
  return { message: `Simulation: ${checked} approved order${checked === 1 ? "" : "s"} checked, ${closed} closed as fully invoiced.` };
});
