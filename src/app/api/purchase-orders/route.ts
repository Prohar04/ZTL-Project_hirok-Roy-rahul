import { ApiError } from "@/lib/api/error";
import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { today } from "@/lib/domain/dates";
import { loadRates, requireRate } from "@/lib/spend/invoices";
import { isCovered } from "@/lib/spend/rules";
import { purchaseOrderInput } from "@/lib/spend/schemas";
import { requireContext } from "@/lib/tenancy/context";
import { openApproval } from "@/lib/workflow/approvals";
import type { Json } from "@/types/database";

const sensitiveData = ["personal", "health", "payment", "financial", "credentials", "special_category"];
const closed = ["rejected", "suspended", "offboarding", "offboarded"];

export const POST = apiHandler(async (request: Request) => {
  const ctx = await requireContext("spend.manage");
  const input = await parseJson(request, purchaseOrderInput);
  const db = ctx.sys();
  const ws = ctx.workspace.id;

  const vendor = await must(db.from("vendors").select("id, tier, status, data_types").eq("id", input.vendorId).eq("workspace_id", ws).single());
  if (closed.includes(vendor.status)) throw new ApiError(400, "vendor_closed", `This vendor is ${vendor.status}, so a new order cannot be raised.`);
  const contracts = await must(db.from("contracts").select("id, vendor_id, status, effective_date, end_date").eq("workspace_id", ws).eq("vendor_id", vendor.id));
  if (input.contractId && !contracts.some((c) => c.id === input.contractId)) throw new ApiError(400, "wrong_contract", "That contract belongs to another vendor.");
  if (input.departmentId) await must(db.from("departments").select("id").eq("id", input.departmentId).eq("workspace_id", ws).single());

  const now = today(ctx.workspace.timezone);
  const fx = requireRate(await loadRates(ctx), input.currency, ctx.workspace.base_currency, now);
  const id = await must(db.rpc("create_purchase_order", {
    p_header: {
      workspace_id: ws, vendor_id: vendor.id, contract_id: input.contractId, department_id: input.departmentId, description: input.description,
      currency: input.currency, fx_rate: fx.rate, fx_date: fx.date, requested_by: ctx.staff.id,
      off_contract: !isCovered(contracts, vendor.id, now), idempotency_key: input.idempotencyKey,
    } as NonNullable<Json>,
    p_items: input.items.map((i) => ({ description: i.description, quantity: i.quantity, unit_price: i.unitPrice })),
  }));

  // A replayed request finds the order already decided: do not open a second approval.
  const order = await must(db.from("purchase_orders").select("number, description, status, base_total").eq("id", id as string).eq("workspace_id", ws).single());
  if (order.status === "pending_approval") {
    await openApproval(ctx, {
      subject: "purchase_order", subjectId: id as string, vendorId: vendor.id, tier: vendor.tier, amount: Number(order.base_total),
      title: `${order.number}: ${order.description}`.slice(0, 200), sensitive: vendor.data_types.some((t) => sensitiveData.includes(t)),
    });
  }
  return { href: `/app/spend/orders/${id}`, message: `${order.number} saved.` };
});
