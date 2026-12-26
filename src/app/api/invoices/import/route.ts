import { z } from "zod";

import { fetchAll } from "@/lib/analytics/queries";
import { ApiError } from "@/lib/api/error";
import { apiHandler, parseJson } from "@/lib/api/server";
import { parseCsv } from "@/lib/domain/csv";
import { recordInvoices, summarise } from "@/lib/spend/invoices";
import { csvInvoiceRow, type InvoiceInput } from "@/lib/spend/schemas";
import { requireContext } from "@/lib/tenancy/context";

const MAX_ROWS = 500;

/** All or nothing: a file with any bad row is rejected with the reasons, so it can be fixed and resent. */
export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("spend.manage");
  const { csv } = await parseJson(request, z.object({ csv: z.string().min(1).max(200_000) }));
  const rows = parseCsv(csv.replace(/^\uFEFF/, ""));
  if (!rows.length) throw new ApiError(400, "empty_file", "The file needs a header row and at least one invoice.");
  if (rows.length > MAX_ROWS) throw new ApiError(400, "too_many_rows", `Import at most ${MAX_ROWS} rows at a time.`);

  const db = ctx.sys();
  const [vendors, orders] = await Promise.all([
    fetchAll((a, b) => db.from("vendors").select("id, name").eq("workspace_id", ctx.workspace.id).order("id").range(a, b)),
    fetchAll((a, b) => db.from("purchase_orders").select("id, number").eq("workspace_id", ctx.workspace.id).order("id").range(a, b)),
  ]);
  const byName = new Map(vendors.map((v) => [v.name.toLowerCase(), v.id]));
  const byNumber = new Map(orders.map((o) => [o.number.toLowerCase(), o.id]));

  const errors: string[] = [];
  const inputs: InvoiceInput[] = [];
  rows.forEach((raw, index) => {
    const line = `Row ${index + 2}`;
    const parsed = csvInvoiceRow.safeParse(raw);
    if (!parsed.success) return errors.push(`${line}: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
    const row = parsed.data;
    const vendorId = byName.get(row.vendor.toLowerCase());
    if (!vendorId) return errors.push(`${line}: no vendor is called "${row.vendor}"`);
    const poId = row.po_number ? byNumber.get(row.po_number.toLowerCase()) : null;
    if (row.po_number && !poId) return errors.push(`${line}: no purchase order ${row.po_number}`);
    inputs.push({ vendorId, poId, number: row.number, amount: row.amount, currency: row.currency, invoiceDate: row.invoice_date });
  });
  if (errors.length) {
    throw new ApiError(400, "invalid_rows", `Nothing was imported. ${errors.slice(0, 8).join(" · ")}${errors.length > 8 ? ` · and ${errors.length - 8} more` : ""}`);
  }
  return { message: summarise(await recordInvoices(ctx, inputs, "import")) };
});
