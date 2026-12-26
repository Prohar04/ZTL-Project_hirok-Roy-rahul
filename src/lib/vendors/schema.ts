import { z } from "zod";

export const dataTypes = [
  "personal",
  "health",
  "payment",
  "financial",
  "credentials",
  "special_category",
  "business_contact",
  "confidential_business",
  "none",
] as const;
export const systemAccess = ["production", "internal_network", "other", "none"] as const;
export const currencies = [
  "USD",
  "EUR",
  "GBP",
  "CHF",
  "SGD",
  "AUD",
  "CAD",
  "JPY",
  "INR",
  "BDT",
] as const;
export const categories = [
  "Software",
  "Cloud infrastructure",
  "Professional services",
  "Data processing",
  "Payments",
  "Logistics",
  "Facilities",
  "Marketing",
  "Manufacturing supply",
  "Other",
];

// Forms send null for an empty field.
const optional = (max = 200) => z.string().trim().max(max).nullable().default(null);
const required = (max = 200) => z.string().trim().min(1, "Required").max(max);
const amount = z.number().min(0).max(1e12).nullable().default(null);
const date = z.iso.date().nullable().default(null);

export const intakeSchema = z.object({
  vendor_name: required(),
  website: optional(),
  registration_number: optional(80),
  tax_id: optional(80),
  category: required(80),
  service_description: z
    .string()
    .trim()
    .min(10, "Describe the service in at least 10 characters")
    .max(4000),
  business_justification: z.string().trim().max(4000).default(""),
  data_types: z.array(z.enum(dataTypes)).default([]),
  system_access: z.array(z.enum(systemAccess)).default([]),
  annual_value: amount,
  currency: z.enum(currencies),
  needed_by: date,
});
export type IntakeInput = z.infer<typeof intakeSchema>;

export const profileSchema = z.object({
  name: required(),
  legal_name: optional(),
  website: optional(),
  category: required(80),
  description: optional(4000),
  ownership: optional(),
  business_owner_id: z.guid().nullable().default(null),
  department_id: z.guid().nullable().default(null),
  data_types: z.array(z.enum(dataTypes)).default([]),
  system_access: z.array(z.enum(systemAccess)).default([]),
  locations: optional(500),
  annual_value: amount,
  currency: z.enum(currencies),
  single_source: z.boolean().default(false),
  blockers: optional(500),
  stage_due_date: date,
  next_review_date: date,
});

export const recordSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("contact"),
    name: required(),
    email: z.email(),
    phone: optional(60),
    title: optional(),
    is_primary: z.boolean().default(false),
    consent: z.boolean().default(false),
    consent_basis: optional(300),
  }),
  z.object({
    kind: z.literal("service"),
    name: required(),
    description: optional(1000),
    criticality: optional(40),
  }),
  z.object({
    kind: z.literal("identifier"),
    type: z.enum(["registration_number", "tax_id", "domain", "duns", "lei"]),
    value: required(120),
  }),
  z.object({
    kind: z.literal("relationship"),
    related_name: required(),
    relationship: z.enum(["subprocessor", "fourth_party", "parent", "reseller"]),
    service: optional(),
    location: optional(),
  }),
]);

export const recordTables = {
  contact: "vendor_contacts",
  service: "vendor_services",
  identifier: "vendor_identifiers",
  relationship: "vendor_relationships",
} as const;
