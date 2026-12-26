import "server-only";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import type { Ctx } from "@/lib/tenancy/context";

export const adapterKeys = ["screening", "ratings", "company_data", "spend", "signature", "notification", "ai"] as const;
export type AdapterKey = (typeof adapterKeys)[number];

type Adapter = { name: string; operations: string; env: string[]; permission: string };

// No live external connector ships in this build: everything except the AI model is a simulator.
export const adapters: Record<AdapterKey, Adapter> = {
  screening: {
    name: "Sanctions and watchlist screening",
    operations: "screenEntity, getMatches",
    env: ["SCREENING_API_KEY"],
    permission: "Would send vendor legal names and registration numbers to the screening provider.",
  },
  ratings: {
    name: "Security and risk ratings",
    operations: "getRating, subscribeVendor",
    env: ["RATINGS_API_KEY"],
    permission: "Would send vendor domains to the ratings provider and receive rating changes.",
  },
  company_data: {
    name: "Company and financial data",
    operations: "lookupCompany, getFinancialSignals",
    env: ["COMPANY_DATA_API_KEY"],
    permission: "Would send vendor identifiers and receive registry and financial signals.",
  },
  spend: {
    name: "Spend and accounting system",
    operations: "importVendors, importInvoices, syncPurchaseOrders",
    env: ["SPEND_API_KEY"],
    permission: "Would read vendors, invoices and purchase orders. It would never execute payments.",
  },
  signature: {
    name: "Electronic signature",
    operations: "sendForSignature, getStatus, cancel",
    env: ["SIGNATURE_API_KEY"],
    permission: "Would upload a document and signer details to the signature provider after a person approves.",
  },
  notification: {
    name: "Email notifications",
    operations: "send, getDeliveryStatus",
    env: ["NOTIFICATION_API_KEY"],
    permission: "Would deliver approved templates to recipients. Demo workspaces never email a real address.",
  },
  ai: {
    name: "AI model provider",
    operations: "generateResponse, generateStructuredOutput, createEmbedding",
    env: ["AI_MODEL", "GOOGLE_AI_STUDIO_API_KEY or OPENAI_API_KEY"],
    permission: "Sends the prompt and the records needed to answer it to the model provider.",
  },
};

export async function adapterMode(ctx: Ctx, adapter: AdapterKey): Promise<"simulation" | "disconnected"> {
  const rows = await must(ctx.sys().from("integration_accounts").select("mode").eq("workspace_id", ctx.workspace.id).eq("adapter", adapter));
  return rows[0]?.mode === "disconnected" ? "disconnected" : "simulation";
}

/** Call before using an adapter, so disconnecting it actually stops it. */
export async function requireAdapter(ctx: Ctx, adapter: AdapterKey) {
  if ((await adapterMode(ctx, adapter)) === "disconnected") {
    throw new ApiError(409, "disconnected", `${adapters[adapter].name} is disconnected. Reconnect it under Integrations.`);
  }
}
