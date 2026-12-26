/** Intake, approvals, tasks, notifications and automations. */
import { daysBetween } from "@/lib/domain/dates";
import { findDuplicates } from "@/lib/domain/duplicates";
import type { TablesInsert } from "@/types/database";

import type { Seed } from "./builder";
import type { Evidence } from "./evidence";
import { domainOf, type VendorSpec } from "./vendors";

type Subject =
  | "vendor_onboarding"
  | "risk_exception"
  | "purchase_order"
  | "renewal_decision"
  | "outbound_draft"
  | "score_override";
type Step = { role: string; group: number; due_days: number; label: string };

const step = (role: string, label: string, group = 1, due_days = 5): Step => ({
  role,
  group,
  due_days,
  label,
});

const policies: {
  name: string;
  subject: Subject;
  tiers?: string[];
  min?: number;
  sensitive?: boolean;
  steps: Step[];
}[] = [
  {
    name: "Critical and high risk onboarding",
    subject: "vendor_onboarding",
    tiers: ["critical", "high"],
    steps: [
      step("risk_analyst", "Risk review"),
      step("compliance", "Compliance review"),
      step("approver", "Final approval", 2),
    ],
  },
  {
    name: "Standard onboarding",
    subject: "vendor_onboarding",
    steps: [step("approver", "Approval")],
  },
  {
    name: "Risk acceptance",
    subject: "risk_exception",
    steps: [step("approver", "Accept the risk")],
  },
  {
    name: "Large purchase",
    subject: "purchase_order",
    min: 100_000,
    steps: [step("finance", "Budget check"), step("approver", "Spend approval", 2)],
  },
  { name: "Purchase", subject: "purchase_order", steps: [step("finance", "Budget check")] },
  {
    name: "Renewal decision",
    subject: "renewal_decision",
    steps: [step("finance", "Budget view"), step("approver", "Decision approval", 2)],
  },
  {
    name: "Outbound document",
    subject: "outbound_draft",
    steps: [step("legal", "Legal review", 1, 3)],
  },
  {
    name: "Score override",
    subject: "score_override",
    steps: [step("approver", "Approve the override", 1, 3)],
  },
];

export function addPolicies(seed: Seed) {
  for (const p of policies) {
    seed.add("approval_policies", {
      name: p.name,
      subject_type: p.subject,
      tiers: p.tiers ?? [],
      min_amount: p.min ?? null,
      sensitive_data_only: p.sensitive ?? false,
      steps: p.steps,
      version: 1,
      active: true,
    });
  }
}

type Request = {
  policy: string;
  subject: Subject;
  subjectId: string;
  vendorId: string;
  title: string;
  by: string;
  amount?: number;
  ago: number;
  /** Staff who have already approved, in step order. */
  approved?: string[];
  conditions?: string;
};

export function addApproval(seed: Seed, request: Request) {
  const policy = policies.find((p) => p.name === request.policy)!;
  const done = request.approved ?? [];
  const finished = done.length === policy.steps.length;
  const row = seed.add("approval_requests", {
    subject_type: request.subject,
    subject_id: request.subjectId,
    vendor_id: request.vendorId,
    title: request.title,
    requested_by: request.by,
    amount: request.amount ?? null,
    status: finished ? (request.conditions ? "approved_with_conditions" : "approved") : "pending",
    conditions: request.conditions ?? null,
    policy_snapshot: { name: policy.name, steps: policy.steps },
    created_at: seed.ago(request.ago),
  });
  const openGroup = finished ? 0 : Math.min(...policy.steps.slice(done.length).map((s) => s.group));
  const pendingRoles: string[] = [];
  policy.steps.forEach((s, i) => {
    const status = i < done.length ? "approved" : s.group === openGroup ? "pending" : "waiting";
    if (status === "pending") pendingRoles.push(s.role);
    seed.add("approval_steps", {
      request_id: row.id,
      group_no: s.group,
      role: s.role,
      label: s.label,
      status,
      due_date: seed.day(s.due_days - Math.min(request.ago, 2)),
      decided_by: done[i] ?? null,
      decided_at: done[i] ? seed.ago(Math.max(0, request.ago - 1)) : null,
      comment: done[i] ? "Reviewed and agreed." : null,
    });
  });
  for (const role of pendingRoles) {
    seed.add("notification_events", {
      recipient_role: role,
      title: `Approval needed: ${request.title}`,
      link: "/app/tasks",
      dedupe_key: `approval:${row.id}:${role}`,
      delivery: "simulated_email",
      created_at: seed.ago(request.ago),
    });
  }
  return row;
}

export function addIntake(
  seed: Seed,
  specs: VendorSpec[],
  vendorIds: Record<string, string>,
  staff: Record<string, string>,
  evidence: Evidence[],
) {
  const checklist = (key: string, done: boolean) => [
    { label: "Duplicate check", done: true },
    { label: "Screening (simulated)", done },
    { label: "Security questionnaire", done },
    {
      label: "Data processing agreement",
      done: done || evidence.some((e) => e.vendor === key && e.type === "dpa"),
    },
    {
      label: "Independent assurance report",
      done: done || evidence.some((e) => e.vendor === key && e.type === "soc2_report"),
    },
  ];
  // vendor, status, requester, days ago, justification
  const linked = [
    [
      "copperfield",
      "submitted",
      "requester",
      2,
      "Urgent documents need same-day delivery between offices.",
    ],
    [
      "oakmere",
      "screening",
      "finance",
      9,
      "Credit reports are needed before extending supplier terms.",
    ],
    [
      "halcyon",
      "in_progress",
      "procurement",
      45,
      "Teams spend hours each week writing call notes.",
    ],
    ["parallax", "in_progress", "finance", 40, "Card fraud losses rose this year."],
    ["junipero", "in_progress", "requester", 30, "Campaign material must be localised."],
    [
      "wrenfield",
      "in_progress",
      "requester",
      24,
      "We need to measure customer satisfaction after support calls.",
    ],
    ["rivet", "approved", "approver2", 50, "Reviews are a bottleneck for the platform team."],
    ["solstice", "approved", "requester", 48, "The current meeting tool lacks captions."],
    ["sablewood", "rejected", "requester", 55, "Brand refresh project."],
  ] as const;
  for (const [key, status, by, ago, justification] of linked) {
    const spec = specs.find((s) => s.key === key)!;
    seed.add("intake_requests", {
      vendor_id: vendorIds[key],
      vendor_name: spec.name,
      website: `https://${domainOf(spec)}`,
      category: spec.category,
      service_description: spec.service,
      business_justification: justification,
      data_types: spec.data,
      system_access: spec.access,
      annual_value: spec.value,
      currency: spec.currency ?? "USD",
      needed_by: seed.day(30 - ago),
      requested_by: staff[by],
      status,
      tier: seed.rows.vendors!.find((v) => v.id === vendorIds[key])!.tier,
      checklist: checklist(key, status === "approved"),
      decision_reason:
        status === "rejected" ? "An existing design supplier already covers this work." : null,
      created_at: seed.ago(ago),
    });
  }

  const copy = { name: "Cobalt Line Cloud Services", website: "https://cobaltline-cloud.example" };
  seed.add("intake_requests", {
    vendor_name: copy.name,
    website: copy.website,
    category: "Cloud infrastructure",
    service_description: "Extra hosting region",
    business_justification: "A project needs capacity in a second region.",
    data_types: ["personal"],
    system_access: ["production"],
    annual_value: 60_000,
    requested_by: staff.requester,
    status: "duplicate_review",
    duplicate_matches: findDuplicates(
      copy,
      seed.rows.vendors!.map((v) => ({ id: v.id!, name: v.name, domain: v.domain })),
    ),
    created_at: seed.ago(1),
  });
  seed.add("intake_requests", {
    vendor_name: "Pinewhistle Event Hire",
    category: "Facilities",
    service_description: "Furniture for the annual meeting",
    annual_value: 6_000,
    requested_by: staff.requester,
    status: "draft",
    created_at: seed.ago(1),
  });
}

export function addTasks(
  seed: Seed,
  vendorIds: Record<string, string>,
  staff: Record<string, string>,
  evidence: Evidence[],
  review: { id: string; title: string },
) {
  const task = (row: Omit<TablesInsert<"tasks">, "workspace_id" | "id">) => seed.add("tasks", row);

  for (const doc of evidence.filter((e) => e.status === "expired")) {
    task({
      vendor_id: vendorIds[doc.vendor],
      title: `Renew expired evidence: ${doc.title}`,
      priority: "high",
      assignee_role: "compliance",
      due_date: seed.day(14),
      source: "system",
      link: `/app/evidence/${doc.id}`,
      dedupe_key: `evidence-expired:${doc.id}`,
    });
  }
  task({
    vendor_id: vendorIds.halcyon,
    title: `Review submitted questionnaire: ${review.title}`,
    assignee_role: "risk_analyst",
    due_date: seed.day(3),
    source: "system",
    link: `/app/questionnaires/${review.id}`,
    dedupe_key: `review:${review.id}`,
  });

  // key, vendor, title, priority, assignee, due, source, link
  const rows = [
    [
      "encrypt",
      "quillstone",
      "Agree a date to encrypt payroll exports",
      "critical",
      "risk_analyst",
      -2,
      "manual",
      "findings",
    ],
    [
      "sessions",
      "veriforge",
      "Confirm all sessions were revoked after the breach",
      "high",
      "owner",
      2,
      "monitoring",
      "vendors",
    ],
    [
      "offboard",
      "meadowgate",
      "Obtain the data return certificate",
      "high",
      "procurement",
      6,
      "system",
      "vendors",
    ],
    [
      "screen",
      "oakmere",
      "Decide the possible screening match",
      "high",
      "compliance",
      1,
      "system",
      "monitoring",
    ],
    [
      "justify",
      "copperfield",
      "Add the cost centre to your courier request",
      "medium",
      "requester",
      4,
      "manual",
      "intake",
    ],
    [
      "quote",
      "cinderpath",
      "Attach the campaign quote to your purchase request",
      "low",
      "requester",
      5,
      "manual",
      "spend",
    ],
    [
      "scope",
      "rivet",
      "Restrict repository access before activating",
      "medium",
      "approver2",
      8,
      "system",
      "vendors",
    ],
    [
      "budget",
      "orchard",
      "Confirm next year's CRM budget",
      "medium",
      "finance",
      10,
      "manual",
      "renewals",
    ],
    [
      "clause",
      "veriforge",
      "Add a breach notification clause at renewal",
      "high",
      "legal",
      15,
      "manual",
      "contracts",
    ],
  ] as const;
  for (const [key, vendor, title, priority, who, due, source, area] of rows) {
    const path = area === "findings" || area === "vendors" ? `vendors/${vendorIds[vendor]}` : area;
    task({
      vendor_id: vendorIds[vendor],
      title,
      priority,
      assignee_id: staff[who],
      due_date: seed.day(due),
      source,
      link: `/app/${path}`,
      dedupe_key: `seed:${key}`,
    });
  }
}

/** The alerts the daily check would have raised, with its own dedupe keys so it raises nothing twice. */
export function addAlerts(
  seed: Seed,
  alertDays: number[],
  overdue: { id: string; title: string; due: string },
) {
  for (const renewal of seed.rows.renewals ?? []) {
    const remaining = daysBetween(seed.today, renewal.notice_deadline);
    const threshold = Math.min(...alertDays.filter((d) => remaining <= d));
    if (renewal.stage === "decided" || remaining < 0 || !Number.isFinite(threshold)) continue;
    const title = seed.rows.contracts!.find((c) => c.id === renewal.contract_id)!.title;
    seed.add("notification_events", {
      recipient_id: renewal.owner_id,
      title: `Notice deadline in ${remaining} days: ${title}`,
      body: `Cancel or renegotiate by ${renewal.notice_deadline}${renewal.auto_renewal ? ". The contract renews automatically." : "."}`,
      link: `/app/renewals/${renewal.id}`,
      dedupe_key: `renewal:${renewal.id}:${threshold}`,
      delivery: "simulated_email",
    });
    seed.add("tasks", {
      vendor_id: renewal.vendor_id,
      title: `Decide renewal: ${title}`,
      priority: threshold <= 60 ? "critical" : "medium",
      assignee_id: renewal.owner_id,
      assignee_role: "procurement",
      due_date: renewal.notice_deadline,
      source: "system",
      link: `/app/renewals/${renewal.id}`,
      dedupe_key: `renewal:${renewal.id}`,
    });
  }
  seed.add("notification_events", {
    recipient_role: "procurement",
    title: `Questionnaire overdue: ${overdue.title}`,
    link: `/app/questionnaires/${overdue.id}`,
    dedupe_key: `overdue:${overdue.id}:${overdue.due}`,
    delivery: "simulated_email",
  });
}

export function addAutomations(
  seed: Seed,
  vendorIds: Record<string, string>,
  eventIds: Record<string, string>,
) {
  // name, trigger, field, value, action, title, role
  const rules = [
    [
      "Reassess after a breach",
      "monitoring_event",
      "type",
      "breach",
      "start_assessment",
      "Reassessment after breach disclosure",
      "risk_analyst",
    ],
    [
      "Chase expired evidence",
      "evidence_expired",
      null,
      null,
      "create_task",
      "Request a current version of the expired evidence",
      "compliance",
    ],
    [
      "Tell procurement when a vendor is approved",
      "vendor_status_changed",
      "status",
      "approved",
      "notify",
      "A vendor was approved and can be activated",
      "procurement",
    ],
    [
      "Escalate critical findings",
      "finding_opened",
      "severity",
      "critical",
      "notify",
      "A critical finding was opened",
      "owner",
    ],
  ] as const;
  const ids = rules.map(
    ([name, trigger, field, value, action, title, role]) =>
      seed.add("automation_rules", {
        name,
        trigger,
        condition_field: field,
        condition_value: value,
        action,
        action_title: title,
        action_role: role,
        enabled: true,
      }).id,
  );
  if (eventIds.veriforge)
    seed.add("automation_executions", {
      rule_id: ids[0],
      event_key: eventIds.veriforge,
      status: "succeeded",
      detail: "Assessment started",
      created_at: seed.ago(6),
    });
  if (vendorIds.solstice)
    seed.add("automation_executions", {
      rule_id: ids[2],
      event_key: `${vendorIds.solstice}:approved`,
      status: "succeeded",
      detail: "Procurement notified",
      created_at: seed.ago(4),
    });
}
