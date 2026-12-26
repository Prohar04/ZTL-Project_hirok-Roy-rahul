import { z } from "zod";

const money = z.number().nonnegative().max(1e12);
const currency = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a three-letter currency code");
const day = z.iso.date();
const text = (max = 200) => z.string().trim().min(1).max(max);

export const purchaseOrderInput = z.object({
  vendorId: z.uuid(),
  contractId: z.uuid().nullable(),
  departmentId: z.uuid().nullable(),
  description: text(500),
  currency,
  items: z.array(z.object({ description: text(), quantity: z.number().positive().max(1e9), unitPrice: money })).min(1).max(50),
  idempotencyKey: z.uuid(),
});

export const invoiceInput = z.object({
  vendorId: z.uuid(),
  poId: z.uuid().nullable().optional(),
  number: text(80),
  amount: money,
  currency,
  invoiceDate: day,
});
export type InvoiceInput = z.output<typeof invoiceInput>;

export const csvInvoiceRow = z.object({
  vendor: text(),
  number: text(80),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Amount must be a plain number such as 1200.50").transform(Number),
  currency,
  invoice_date: day,
  po_number: z.string().optional(),
});

export const rateInput = z.object({ currency, rate: z.number().positive().max(1e6), date: day });
export const budgetInput = z.object({ departmentId: z.uuid(), fiscalYear: z.number().int().min(2000).max(2100), amount: money });
export const quoteInput = z.object({
  vendorId: z.uuid(), requestTitle: text(), amount: money, currency, termMonths: z.number().int().min(1).max(120),
  validUntil: day.nullable(), notes: z.string().max(1000).nullable(),
});
export const savingsInput = z.object({ vendorId: z.uuid(), title: text(), baseline: money, achieved: money, method: text(500), recordedOn: day });

const score = z.coerce.number().int().min(1).max(5);
export const performanceInput = z.discriminatedUnion("type", [
  z.object({ type: z.literal("review"), vendorId: z.uuid(), period: day, quality: score, delivery: score, support: score, comment: z.string().max(1000).nullable() }),
  z.object({ type: z.literal("incident"), vendorId: z.uuid(), title: text(), description: z.string().max(2000).nullable(), severity: z.enum(["low", "medium", "high", "critical"]), occurredOn: day }),
  z.object({ type: z.literal("sla"), vendorId: z.uuid(), metric: text(), period: day, target: z.number(), actual: z.number(), breached: z.boolean() }),
]);
