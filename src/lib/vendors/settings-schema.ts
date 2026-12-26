import { z } from "zod";

import { roles } from "@/lib/auth/permissions";

import { currencies } from "./schema";

const optional = (max = 200) => z.string().trim().max(max).nullable().default(null);

export const staffSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.email(),
  title: optional(),
  role: z.enum(roles),
  department_id: z.guid().nullable().default(null),
});

export const industries = [
  "financial_services",
  "healthcare",
  "saas",
  "manufacturing",
  "retail",
  "public_sector",
  "general",
] as const;

// A bad timezone or currency would break date and money formatting on every page.
const timezone = z
  .string()
  .max(64)
  .refine((zone) => {
    try {
      new Intl.DateTimeFormat("en-GB", { timeZone: zone });
      return true;
    } catch {
      return false;
    }
  }, "Unknown timezone");

export const workspaceSchema = z.object({
  name: z.string().trim().min(1).max(120),
  industry: z.enum(industries),
  base_currency: z.enum(currencies),
  timezone,
  risk_appetite: z.enum(["cautious", "balanced", "open"]),
  alert_days: z
    .string()
    .trim()
    .regex(/^\d{1,3}(\s*,\s*\d{1,3}){0,7}$/, "List up to 8 day counts, such as 180, 90, 30")
    .transform((value) =>
      [...new Set(value.split(",").map(Number))].filter((n) => n > 0).sort((a, b) => b - a),
    ),
  legal_name: z.string().trim().min(1).max(200),
  website: optional(),
  description: optional(2000),
  regions: optional(500),
});

export const departmentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  cost_center: optional(40),
});

export const policySubjects = [
  "vendor_onboarding",
  "risk_exception",
  "purchase_order",
  "renewal_decision",
  "outbound_draft",
  "score_override",
] as const;
// Only roles that can decide approvals; a step for anyone else could never be completed.
export const approverRoles = roles.filter((role) => role !== "requester");

export const policySchema = z.object({
  id: z.guid().nullable().default(null),
  name: z.string().trim().min(1).max(120),
  subject_type: z.enum(policySubjects),
  tiers: z.array(z.enum(["critical", "high", "medium", "low"])).default([]),
  min_amount: z.number().min(0).nullable().default(null),
  sensitive_data_only: z.boolean().default(false),
  active: z.boolean().default(true),
  steps: z
    .array(
      z.object({
        label: z.string().trim().min(1, "Name each step").max(80),
        role: z.enum(approverRoles as [string, ...string[]]),
        group: z.number().int().min(1).max(9),
        due_days: z.number().int().min(1).max(90),
      }),
    )
    .min(1)
    .max(8),
});
export type PolicyInput = z.input<typeof policySchema>;
