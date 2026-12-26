/** AI settings and history, knowledge base, drafts, integrations and the historical audit trail. */
import type { Seed } from "./builder";

export function addAiSettings(seed: Seed) {
  // tier, category, level (1 observe, 2 recommend, 3 approval required, 4 autonomous within policy)
  const policies = [
    ["any", "classification", 2],
    ["any", "extraction", 2],
    ["any", "reminder", 4],
    ["any", "report", 2],
    ["any", "task", 4],
    ["any", "scoring", 2],
    ["any", "triage", 3],
    ["critical", "reminder", 3],
    ["critical", "task", 3],
  ] as const;
  for (const [vendor_tier, action_category, level] of policies) {
    seed.add("ai_policies", {
      agent: "any",
      vendor_tier,
      action_category,
      level,
      confidence_threshold: action_category === "triage" ? 0.85 : 0.7,
    });
  }
  for (const adapter of [
    "screening",
    "ratings",
    "company_data",
    "spend",
    "signature",
    "notification",
    "ai",
  ] as const) {
    seed.add("integration_accounts", { adapter, mode: "simulation" });
  }
  seed.add("subscription_records", { plan: "demo", status: "active" });
}

export function addKnowledge(seed: Seed) {
  const documents = [
    [
      "Third-party risk policy",
      "policy",
      "Every supplier that touches company data is assessed before it is activated.\n\nCritical suppliers are reviewed every six months, high risk suppliers every year.\n\nNobody approves their own request or accepts their own exception.",
    ],
    [
      "Risk appetite statement",
      "risk_appetite",
      "We accept medium residual risk where a named owner tracks the follow-up.\n\nHigh or critical residual risk needs a time-limited exception accepted by an approver.\n\nWe do not accept unresolved sanctions matches.",
    ],
    [
      "Contract negotiation playbook",
      "playbook",
      "Ask for breach notification within 24 hours and accept no more than 72 hours.\n\nLiability should be at least twelve months of fees and higher for data protection failures.\n\nAvoid automatic renewal periods longer than twelve months.",
    ],
    [
      "Decision record: telephony supplier exit",
      "decision",
      "Last year we exited a telephony supplier after three service level failures.\n\nThe lesson: start the replacement search at least six months before the notice deadline.",
    ],
  ] as const;
  for (const [title, kind, content] of documents) {
    const doc = seed.add("knowledge_documents", {
      title,
      kind,
      content,
      retention_until: seed.month(36),
    });
    content
      .split("\n\n")
      .forEach((chunk, position) =>
        seed.add("knowledge_chunks", { document_id: doc.id, position, content: chunk }),
      );
  }
  for (const [title, content] of [
    [
      "Preferred data region",
      "Prefer suppliers that can store personal data in the United Kingdom or the European Union.",
    ],
    [
      "Renewal lead time",
      "Procurement wants a renewal recommendation at least 45 days before any notice deadline.",
    ],
    [
      "Reporting cadence",
      "The risk committee meets on the first week of each quarter and receives the supplier risk summary.",
    ],
    [
      "Payroll supplier sensitivity",
      "Payroll changes need four weeks of parallel running, so plan exits early.",
    ],
  ]) {
    seed.add("ai_memories", { title, content, source: "staff", expires_on: seed.month(12) });
  }
}

export function addDrafts(
  seed: Seed,
  vendorIds: Record<string, string>,
  staff: Record<string, string>,
  renewals: { orchard: string; cobaltline: string },
) {
  const cite = (label: string, href: string) => ({ label, href });
  const draft = (
    kind: "remediation_request" | "renegotiation_brief" | "renewal_notice" | "board_report",
    vendor: string | null,
    title: string,
    body: string,
    status: "draft" | "pending_approval" | "approved",
    renewal: string | null,
    citations: { label: string; href: string }[],
  ) =>
    seed.add("drafts", {
      kind,
      vendor_id: vendor ? vendorIds[vendor] : null,
      renewal_id: renewal,
      title,
      body,
      status,
      citations,
      ai_generated: false,
      created_by: staff.procurement,
      approved_by: status === "approved" ? staff.legal : null,
    });

  const brief = draft(
    "renegotiation_brief",
    "orchard",
    "Renegotiation brief: Orchard CRM Systems",
    "Aim: keep the service, reduce unused seats and add a 24 hour breach notification commitment.\n\nLeverage: 40 seats were added this year while usage stayed flat.\n\nFallback: accept 72 hour notification if audit rights improve.",
    "pending_approval",
    renewals.orchard,
    [
      cite("Orchard CRM renewal", `/app/renewals/${renewals.orchard}`),
      cite("Orchard CRM Systems", `/app/vendors/${vendorIds.orchard}`),
    ],
  );
  draft(
    "remediation_request",
    "quillstone",
    "Remediation request: payroll export encryption",
    "Please encrypt payroll export files in transit and at rest, and confirm the date this will be complete.\n\nReply with evidence of the change.",
    "draft",
    null,
    [cite("Quillstone Payroll findings", `/app/vendors/${vendorIds.quillstone}`)],
  );
  draft(
    "renewal_notice",
    "cobaltline",
    "Notice of non-renewal: Cobaltline Cloud",
    "We give notice that the current agreement will not renew automatically at the end of its term. We would like to discuss revised terms.\n\nThis is a draft. It has not been sent.",
    "draft",
    renewals.cobaltline,
    [cite("Cobaltline renewal", `/app/renewals/${renewals.cobaltline}`)],
  );
  draft(
    "board_report",
    null,
    "Supplier risk summary for the last quarter",
    "One critical finding is open. One supplier disclosed a breach. One supplier is suspended for service failures. Three pieces of evidence have expired.",
    "approved",
    null,
    [cite("Supplier analytics", "/app/analytics")],
  );
  return { brief };
}

export function addAiHistory(
  seed: Seed,
  vendorIds: Record<string, string>,
  staff: Record<string, string>,
) {
  // Seeded history is labelled as rules output: no model was called for it.
  for (const [agent, kind, prompt, answer, ago] of [
    [
      "intake",
      "classification",
      "Classify the Halcyon AI Transcribe request",
      "High inherent risk: personal data with production access and no alternative supplier.",
      45,
    ],
    [
      "assessment",
      "gap_check",
      "Check the Halcyon questionnaire against its evidence",
      "The multi-factor answer conflicts with an exception in the assurance report.",
      2,
    ],
    [
      "monitoring",
      "triage",
      "Triage the Veriforge breach disclosure",
      "Treat as high severity and reassess, because the service holds credentials.",
      6,
    ],
  ] as const) {
    seed.add("ai_tasks", {
      agent,
      kind,
      prompt,
      answer,
      status: "completed",
      provider: "rules",
      model: null,
      prompt_version: "seed-1",
      tokens: 0,
      cost: 0,
      created_by: staff.risk_analyst,
      created_at: seed.ago(ago),
      citations: [
        {
          label: "Vendor record",
          href: `/app/vendors/${vendorIds[agent === "monitoring" ? "veriforge" : "halcyon"]}`,
        },
      ],
    });
  }
}

export function addAudit(
  seed: Seed,
  vendorIds: Record<string, string>,
  staff: Record<string, string>,
  names: Record<string, string>,
) {
  // days ago, staff, kind, action, record type, vendor, before, after, reason
  const events = [
    [
      200,
      "approver",
      "human",
      "update",
      "assessments",
      "cobaltline",
      { status: "pending_review" },
      { status: "completed", decision: "accept" },
      "Controls reviewed",
    ],
    [
      55,
      "requester",
      "human",
      "insert",
      "intake_requests",
      "sablewood",
      null,
      { status: "submitted" },
      null,
    ],
    [
      50,
      "compliance",
      "human",
      "update",
      "screening_matches",
      "ferrow",
      { status: "possible" },
      { status: "dismissed" },
      "Different registration number and country.",
    ],
    [
      45,
      "procurement",
      "human",
      "insert",
      "intake_requests",
      "halcyon",
      null,
      { status: "submitted" },
      null,
    ],
    [
      40,
      null,
      "system",
      "update",
      "evidence_documents",
      "tessellate",
      { status: "valid" },
      { status: "expired" },
      "Certificate passed its expiry date",
    ],
    [
      40,
      "approver",
      "human",
      "update",
      "vendors",
      "sablewood",
      { status: "screening" },
      { status: "rejected" },
      "An existing design supplier already covers this work.",
    ],
    [
      30,
      null,
      "system",
      "insert",
      "monitoring_events",
      "ferrow",
      null,
      { type: "financial_downgrade" },
      "Simulated feed",
    ],
    [
      25,
      "risk_analyst",
      "human",
      "insert",
      "findings",
      "quillstone",
      null,
      { severity: "critical", status: "open" },
      "Found during file review",
    ],
    [
      14,
      "owner",
      "human",
      "update",
      "vendors",
      "tidewater",
      { status: "active" },
      { status: "suspended" },
      "Repeated service level misses",
    ],
    [
      7,
      null,
      "ai",
      "insert",
      "screening_matches",
      "oakmere",
      null,
      { status: "possible" },
      "Name similarity above threshold",
    ],
    [
      6,
      null,
      "system",
      "insert",
      "monitoring_events",
      "veriforge",
      null,
      { type: "breach" },
      "Simulated breach disclosure",
    ],
    [
      6,
      "approver",
      "human",
      "update",
      "approval_requests",
      "rivet",
      { status: "pending" },
      { status: "approved_with_conditions" },
      "Restrict repository access first",
    ],
    [
      2,
      null,
      "vendor",
      "update",
      "questionnaire_assignments",
      "halcyon",
      { status: "in_progress" },
      { status: "submitted" },
      null,
    ],
    [
      1,
      "risk_analyst",
      "human",
      "insert",
      "score_overrides",
      "mosaic",
      null,
      { score: 25, status: "requested" },
      "Data footprint reduced",
    ],
  ] as const;
  // The id of the record itself, not of its vendor.
  const recordId = (table: string, vendorId: string) =>
    table === "vendors"
      ? vendorId
      : (((seed.rows as Record<string, { id?: unknown; vendor_id?: string | null }[]>)[table]?.find(
          (r) => r.vendor_id === vendorId,
        )?.id as string | undefined) ?? null);
  const roles: Record<string, string> = { approver2: "approver" };
  for (const [ago, who, actor_kind, action, record_type, vendor, before, after, reason] of events) {
    seed.add("audit_events", {
      actor_staff_id: who ? staff[who] : null,
      actor_name: who ? names[who] : actor_kind === "vendor" ? "Vendor contact" : null,
      actor_role: who ? (roles[who] ?? who) : null,
      actor_kind,
      action,
      record_type,
      record_id: recordId(record_type, vendorIds[vendor]),
      before,
      after: { vendor_id: vendorIds[vendor], ...after },
      reason,
      created_at: seed.ago(ago),
    });
  }
}
