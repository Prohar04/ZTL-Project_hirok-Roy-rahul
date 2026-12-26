/** Automation rule shape, shared by the builder form and the route handlers. */
import { z } from "zod";

import { roles } from "@/lib/auth/permissions";

export const triggerFields = {
  monitoring_event: ["type", "severity", "match_status"],
  evidence_expired: ["type"],
  vendor_status_changed: ["status", "tier"],
  finding_opened: ["severity", "domain"],
} as const satisfies Record<string, readonly string[]>;

export const triggers = Object.keys(triggerFields) as (keyof typeof triggerFields)[];
export const actions = ["create_task", "notify", "start_assessment"] as const;

export const ruleSchema = z
  .object({
    name: z.string().trim().min(3).max(100),
    trigger: z.enum(triggers),
    condition_field: z.string().nullish(),
    condition_value: z.string().trim().max(80).nullish(),
    action: z.enum(actions),
    action_title: z.string().trim().min(3).max(160),
    action_role: z.enum(roles),
    enabled: z.boolean(),
  })
  .superRefine((rule, context) => {
    if (!rule.condition_field) return;
    if (!(triggerFields[rule.trigger] as readonly string[]).includes(rule.condition_field)) {
      context.addIssue({ code: "custom", path: ["condition_field"], message: `This trigger has these fields: ${triggerFields[rule.trigger].join(", ")}` });
    }
    if (!rule.condition_value) context.addIssue({ code: "custom", path: ["condition_value"], message: "Give the value the field must equal" });
  })
  .transform((rule) => ({
    ...rule,
    condition_field: rule.condition_field || null,
    condition_value: rule.condition_field ? (rule.condition_value ?? null) : null,
  }));
