/** Assembles each demo workspace in memory. No database access, so it can be unit tested. */
import type { Industry } from "@/lib/packs";
import type { TablesInsert } from "@/types/database";

import { createSeed, email, type Rows, type Seed } from "./builder";
import { addContract, addPlaybook, type ContractSpec } from "./contracts";
import { addEvidence } from "./evidence";
import { addAiHistory, addAiSettings, addAudit, addDrafts, addKnowledge } from "./platform";
import { addMonitoring, addPerformance, addPurchasing, addSpend } from "./operations";
import { addQuestionnaires, addTemplates } from "./questionnaires";
import { addRisk, type Model } from "./risk";
import { addVendors, isolationVendors, primaryVendors } from "./vendors";
import {
  addAlerts,
  addApproval,
  addAutomations,
  addIntake,
  addPolicies,
  addTasks,
} from "./workflow";

export type Kind = "primary" | "isolation";

export const settings: Record<
  Kind,
  { industry: Industry; base_currency: string; timezone: string; alert_days: number[] }
> = {
  primary: {
    industry: "financial_services",
    base_currency: "USD",
    timezone: "Europe/London",
    alert_days: [180, 90, 60, 30],
  },
  isolation: {
    industry: "healthcare",
    base_currency: "USD",
    timezone: "America/New_York",
    alert_days: [180, 90, 60, 30],
  },
};

/** Every seeded table, parents before children. */
export const insertOrder: (keyof Rows)[] = [
  "departments",
  "staff",
  "organization_profiles",
  "vendors",
  "vendor_contacts",
  "vendor_services",
  "vendor_identifiers",
  "vendor_relationships",
  "vendor_status_history",
  "intake_requests",
  "approval_policies",
  "approval_requests",
  "approval_steps",
  "exchange_rates",
  "questionnaire_templates",
  "questionnaire_versions",
  "questions",
  "control_mappings",
  "assessments",
  "questionnaire_assignments",
  "answers",
  "comments",
  "evidence_documents",
  "risk_factor_values",
  "findings",
  "remediation_actions",
  "risk_exceptions",
  "score_overrides",
  "screening_matches",
  "risk_scores",
  "contracts",
  "contract_versions",
  "contract_fields",
  "clause_playbooks",
  "contract_clauses",
  "obligations",
  "renewals",
  "budgets",
  "quotes",
  "purchase_orders",
  "purchase_order_items",
  "invoices",
  "spend_records",
  "savings_records",
  "performance_reviews",
  "sla_metrics",
  "incidents",
  "monitoring_events",
  "automation_rules",
  "automation_executions",
  "tasks",
  "notification_events",
  "ai_policies",
  "ai_memories",
  "knowledge_documents",
  "knowledge_chunks",
  "ai_tasks",
  "drafts",
  "integration_accounts",
  "subscription_records",
  "audit_events",
];

// key (also the staff handle used across the seed), name, title, role, department
type Person = [string, string, string, string, string];

const people: Record<Kind, Person[]> = {
  primary: [
    ["owner", "Amara Okafor", "Chief Operating Officer", "owner", "Operations"],
    ["procurement", "Daniel Reyes", "Head of Procurement", "procurement", "Operations"],
    [
      "risk_analyst",
      "Priya Nair",
      "Third-party Risk Analyst",
      "risk_analyst",
      "Risk and Compliance",
    ],
    ["compliance", "Tomas Lindqvist", "Compliance Manager", "compliance", "Risk and Compliance"],
    ["legal", "Helen Cho", "Senior Counsel", "legal", "Legal"],
    ["finance", "Marcus Webb", "Financial Controller", "finance", "Finance"],
    ["approver", "Sofia Marchetti", "Chief Financial Officer", "approver", "Finance"],
    ["approver2", "Jonah Bright", "Chief Technology Officer", "approver", "Technology"],
    ["requester", "Leah Kim", "Marketing Manager", "requester", "Marketing"],
  ],
  isolation: [
    ["owner", "Ruth Alvarez", "Practice Director", "owner", "Administration"],
    ["procurement", "Owen Barr", "Purchasing Lead", "procurement", "Administration"],
    [
      "risk_analyst",
      "Mei Tanaka",
      "Privacy and Risk Officer",
      "risk_analyst",
      "Clinical Operations",
    ],
    ["compliance", "Ines Duarte", "Compliance Lead", "compliance", "Clinical Operations"],
    ["legal", "Victor Hale", "Counsel", "legal", "Administration"],
    ["finance", "Nora Quinn", "Finance Manager", "finance", "Administration"],
    ["approver", "Samuel Adeyemi", "Medical Director", "approver", "Clinical Operations"],
    ["requester", "Tara Singh", "Clinic Manager", "requester", "Clinical Operations"],
  ],
};

const departmentNames: Record<Kind, string[]> = {
  primary: [
    "Technology",
    "Operations",
    "Finance",
    "Risk and Compliance",
    "Legal",
    "Marketing",
    "People",
  ],
  isolation: ["Clinical Operations", "Administration"],
};

function addOrganization(seed: Seed, kind: Kind, workspaceName: string) {
  const departments: Record<string, string> = {};
  departmentNames[kind].forEach(
    (name, i) =>
      (departments[name] = seed.add("departments", {
        name,
        cost_center: `CC-${(i + 1) * 100}`,
      }).id),
  );
  const domain = `${workspaceName
    .toLowerCase()
    .replace(" group", "")
    .replace(/[^a-z]+/g, "-")}.example`;
  const staff: Record<string, string> = {};
  const names: Record<string, string> = {};
  for (const [key, name, title, role, department] of people[kind]) {
    staff[key] = seed.add("staff", {
      name,
      title,
      role,
      email: email(name, domain),
      department_id: departments[department],
    }).id;
    names[key] = name;
  }
  seed.add("organization_profiles", {
    legal_name: `${workspaceName} (fictitious)`,
    website: `https://${domain}`,
    description:
      kind === "primary"
        ? "A mid-size financial services company used as synthetic demonstration data."
        : "A small clinic group used to demonstrate that workspaces are isolated.",
    regions:
      kind === "primary"
        ? ["United Kingdom", "European Union", "United States"]
        : ["United States"],
  });
  return { departments, staff, names };
}

const primaryContracts: ContractSpec[] = [
  {
    vendor: "cobaltline",
    title: "Cobaltline Hosting Agreement",
    type: "msa",
    value: 480_000,
    effective: -980,
    end: 115,
    noticeDays: 90,
    autoRenewal: true,
    datesVerified: true,
    terms: { payment_terms: "unacceptable", sla: "preferred" },
    confirmed: ["parties", "value", "end_date", "auto_renewal", "notice_period_days"],
  },
  {
    vendor: "ledgerpeak",
    title: "Ledgerpeak Payment Services Agreement",
    type: "msa",
    value: 365_000,
    effective: -530,
    end: 200,
    noticeDays: 60,
    datesVerified: true,
    terms: { breach_notification: "preferred", audit_rights: "preferred" },
    confirmed: ["parties", "value", "end_date", "breach_notification", "audit_rights"],
  },
  {
    vendor: "quillstone",
    title: "Quillstone Payroll Subscription",
    type: "saas",
    value: 142_000,
    effective: -410,
    end: 320,
    noticeDays: 30,
    datesVerified: true,
    terms: { data_protection: "preferred" },
    confirmed: ["end_date", "data_protection"],
  },
  {
    vendor: "orchard",
    title: "Orchard CRM Subscription",
    type: "saas",
    value: 118_000,
    currency: "EUR",
    effective: -290,
    end: 75,
    noticeDays: 30,
    autoRenewal: true,
  },
  {
    vendor: "tessellate",
    title: "Tessellate Warehouse Subscription",
    type: "saas",
    value: 164_000,
    currency: "EUR",
    effective: -570,
    end: 160,
    noticeDays: 90,
    autoRenewal: true,
  },
  {
    vendor: "veriforge",
    title: "Veriforge Identity Subscription",
    type: "saas",
    value: 198_000,
    effective: -490,
    end: 240,
    noticeDays: 60,
    datesVerified: true,
    terms: { breach_notification: "missing", liability_cap: "unacceptable" },
    confirmed: ["end_date", "liability_cap"],
  },
  {
    vendor: "mosaic",
    title: "Mosaic Helpdesk Subscription",
    type: "saas",
    value: 68_000,
    currency: "GBP",
    effective: -330,
    end: 400,
    noticeDays: 30,
  },
  {
    vendor: "silverfen",
    title: "Silverfen Network Services Agreement",
    type: "msa",
    value: 276_000,
    effective: -540,
    end: 520,
    noticeDays: 90,
    datesVerified: true,
    amendment: true,
    terms: { sla: "preferred" },
    confirmed: ["end_date", "value"],
  },
  {
    vendor: "palisade",
    title: "Palisade Managed Detection Statement of Work",
    type: "sow",
    value: 96_000,
    effective: -270,
    end: 95,
    noticeDays: 30,
    terms: { breach_notification: "preferred", liability_cap: "preferred" },
  },
  {
    vendor: "aster",
    title: "Aster Benefits Services Agreement",
    type: "other",
    value: 57_000,
    effective: -600,
    end: 130,
    noticeDays: 60,
    autoRenewal: true,
    terms: { sla: "unacceptable", audit_rights: "unacceptable" },
  },
  {
    vendor: "kestrel",
    title: "Kestrel Email Subscription",
    type: "saas",
    status: "expired",
    value: 54_000,
    effective: -385,
    end: -20,
    noticeDays: 30,
  },
  {
    vendor: "redshore",
    title: "Redshore Card Programme Agreement",
    type: "other",
    status: "terminated",
    value: 48_000,
    effective: -760,
    end: -30,
    noticeDays: 30,
  },
];

export function buildSeed(
  kind: Kind,
  workspace: { id: string; name: string },
  today: string,
  model: Model,
) {
  const seed = createSeed(workspace.id, today);
  const specs = kind === "primary" ? primaryVendors : isolationVendors;
  const { departments, staff, names } = addOrganization(seed, kind, workspace.name);
  addPolicies(seed);
  addPlaybook(seed);
  addAiSettings(seed);
  const vendorIds = addVendors(seed, specs, staff, departments);
  const vendorNames = Object.fromEntries(specs.map((s) => [s.key, s.name]));
  const evidence = addEvidence(seed, vendorIds, vendorNames);
  const risk = addRisk(seed, specs, vendorIds, staff, evidence, model);

  const contractIds: Record<string, string> = {};
  const renewals: Record<string, TablesInsert<"renewals"> & { id: string }> = {};
  const contracts: ContractSpec[] =
    kind === "primary"
      ? primaryContracts
      : [
          {
            vendor: "bluecedar",
            title: "Blue Cedar Records Agreement",
            type: "msa",
            value: 190_000,
            effective: -400,
            end: 330,
            noticeDays: 60,
          },
        ];
  for (const spec of contracts) {
    const added = addContract(seed, spec, {
      buyer: workspace.name,
      vendorId: vendorIds[spec.vendor],
      vendorName: vendorNames[spec.vendor],
      ownerId: staff.procurement,
      legalId: staff.legal,
    });
    contractIds[spec.vendor] = added.contract.id;
    if (added.renewal) renewals[spec.vendor] = added.renewal;
  }

  addSpend(seed, specs, vendorIds, departments, kind === "primary" ? 12 : 6);
  addPerformance(seed, specs, vendorIds, staff);

  if (kind === "isolation") {
    const templates = addTemplates(seed);
    seed.add("intake_requests", {
      vendor_id: vendorIds.quietharbor,
      vendor_name: vendorNames.quietharbor,
      category: "Facilities",
      service_description: "Linen service",
      business_justification: "The current supplier is closing.",
      requested_by: staff.requester,
      status: "submitted",
      annual_value: 18_000,
    });
    addAutomations(seed, vendorIds, {});
    return {
      rows: seed.rows,
      ownerStaffId: staff.owner,
      versionIds: templates.map((t) => t.versionId),
    };
  }

  const { assignments, versionIds } = addQuestionnaires(
    seed,
    vendorIds,
    vendorNames,
    evidence,
    staff,
    risk.assessmentIds,
  );
  addPurchasing(seed, vendorIds, departments, staff, contractIds);
  const eventIds = addMonitoring(seed, vendorIds);
  addIntake(seed, specs, vendorIds, staff, evidence);

  const orchard = renewals.orchard;
  const orchardSpend = (seed.rows.spend_records ?? [])
    .filter((r) => r.vendor_id === vendorIds.orchard)
    .reduce((sum, r) => sum + Number(r.amount), 0);
  Object.assign(orchard, {
    stage: "in_review",
    decision: "renegotiate",
    decision_reason: "Seat usage is flat and the price rose.",
    review_pack: {
      generatedAt: seed.ago(3),
      generatedBy: "rules",
      spend: { last12Months: orchardSpend, currency: "USD" },
      performance: { quality: 4, delivery: 4, support: 4 },
      riskTrend: (seed.rows.risk_scores ?? [])
        .filter((r) => r.vendor_id === vendorIds.orchard)
        .map((r) => ({ date: r.computed_at!.slice(0, 10), score: r.score })),
      openFindings: [],
      obligations: (seed.rows.obligations ?? [])
        .filter((o) => o.vendor_id === vendorIds.orchard)
        .map((o) => ({ title: o.title, dueDate: o.due_date ?? null })),
      alternatives: ["Renew with fewer seats", "Request quotes from two other CRM suppliers"],
      recommendation: {
        action: "renegotiate",
        rationale:
          "Usage does not justify the seats added this year, and the contract renews automatically.",
      },
    },
  });

  const { brief } = addDrafts(seed, vendorIds, staff, {
    orchard: orchard.id,
    cobaltline: renewals.cobaltline.id,
  });
  const request = (row: Parameters<typeof addApproval>[1]) => addApproval(seed, row);
  request({
    policy: "Critical and high risk onboarding",
    subject: "vendor_onboarding",
    subjectId: vendorIds.halcyon,
    vendorId: vendorIds.halcyon,
    title: "Onboard Halcyon AI Transcribe",
    by: staff.procurement,
    amount: 60_000,
    ago: 4,
    approved: [staff.risk_analyst],
  });
  request({
    policy: "Risk acceptance",
    subject: "risk_exception",
    subjectId: risk.exceptions.marlowe,
    vendorId: vendorIds.marlowe,
    title: "Accept risk: Marlowe lawful basis not documented",
    by: staff.risk_analyst,
    ago: 2,
  });
  const campaign = seed.rows.purchase_orders!.find((o) => o.vendor_id === vendorIds.cinderpath)!;
  request({
    policy: "Purchase",
    subject: "purchase_order",
    subjectId: campaign.id!,
    vendorId: vendorIds.cinderpath,
    title: "Purchase: spring campaign design",
    by: staff.requester,
    amount: Number(campaign.base_total),
    ago: 3,
  });
  request({
    policy: "Renewal decision",
    subject: "renewal_decision",
    subjectId: orchard.id,
    vendorId: vendorIds.orchard,
    title: "Renegotiate Orchard CRM Subscription",
    by: staff.procurement,
    amount: 127_440,
    ago: 3,
  });
  request({
    policy: "Outbound document",
    subject: "outbound_draft",
    subjectId: brief.id,
    vendorId: vendorIds.orchard,
    title: "Review: Orchard CRM renegotiation brief",
    by: staff.procurement,
    ago: 2,
  });
  request({
    policy: "Score override",
    subject: "score_override",
    subjectId: risk.overrides.mosaic.id,
    vendorId: vendorIds.mosaic,
    title: "Override Mosaic Helpdesk score to 25",
    by: staff.risk_analyst,
    ago: 1,
  });
  request({
    policy: "Standard onboarding",
    subject: "vendor_onboarding",
    subjectId: vendorIds.rivet,
    vendorId: vendorIds.rivet,
    title: "Onboard Rivet Code Review Co",
    by: staff.procurement,
    amount: 34_000,
    ago: 7,
    approved: [staff.approver],
    conditions: "Restrict repository access to named projects before activation.",
  });
  request({
    policy: "Standard onboarding",
    subject: "vendor_onboarding",
    subjectId: vendorIds.solstice,
    vendorId: vendorIds.solstice,
    title: "Onboard Solstice Video Meetings",
    by: staff.requester,
    amount: 41_000,
    ago: 5,
    approved: [staff.approver2],
  });

  const review = assignments.halcyon;
  addTasks(seed, vendorIds, staff, evidence, review);
  addAlerts(seed, settings.primary.alert_days, assignments.junipero);
  seed.add("notification_events", {
    recipient_id: staff.owner,
    title: "Veriforge Identity disclosed a breach",
    body: "The score was recalculated and a reassessment was opened.",
    link: `/app/vendors/${vendorIds.veriforge}`,
    dedupe_key: "seed:breach",
    created_at: seed.ago(6),
  });
  seed.add("notification_events", {
    recipient_role: "compliance",
    title: "Possible screening match: Oakmere Credit Bureau",
    link: "/app/monitoring",
    dedupe_key: "seed:screening",
    created_at: seed.ago(7),
    read_at: seed.ago(6),
  });
  addAutomations(seed, vendorIds, eventIds);
  addKnowledge(seed);
  addAiHistory(seed, vendorIds, staff);
  addAudit(seed, vendorIds, staff, names);

  return { rows: seed.rows, ownerStaffId: staff.owner, versionIds };
}
