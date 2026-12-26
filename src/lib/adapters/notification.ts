import "server-only";

import type { Ctx } from "@/lib/tenancy/context";
import { notify } from "@/lib/workflow/events";

import { requireAdapter } from "./index";

/** Simulated email: recorded as an in-app notification labelled as simulated, never delivered. */
export const notificationAdapter = {
  async send(ctx: Ctx, message: { title: string; body?: string; link?: string; staffId?: string | null; role?: string; dedupeKey: string }) {
    await requireAdapter(ctx, "notification");
    await notify(ctx, { ...message, email: true });
    return { status: "simulated_email" as const };
  },
  getDeliveryStatus: () => "simulated_email" as const,
};
