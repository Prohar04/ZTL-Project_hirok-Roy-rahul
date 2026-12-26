import "server-only";

import type { Ctx } from "@/lib/tenancy/context";

import { requireAdapter } from "./index";

/** Simulated signature provider: nothing leaves the platform and nobody is asked to sign. */
export const signatureAdapter = {
  async sendForSignature(ctx: Ctx, documentId: string) {
    await requireAdapter(ctx, "signature");
    return { envelopeId: `sim-${documentId}`, status: "sent_simulated" as const };
  },
  async getStatus(ctx: Ctx, envelopeId: string) {
    await requireAdapter(ctx, "signature");
    return { envelopeId, status: "sent_simulated" as const };
  },
  async cancel(ctx: Ctx, envelopeId: string) {
    await requireAdapter(ctx, "signature");
    return { envelopeId, status: "cancelled_simulated" as const };
  },
};
