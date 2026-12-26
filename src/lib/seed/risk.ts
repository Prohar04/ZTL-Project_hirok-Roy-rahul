/** Assessments, findings and factor values. Every score comes from the one scoring formula. */
import type { FactorKey } from "@/lib/domain/factors";
import { computeScore, FORMULA_VERSION, type Factor, type FactorValue } from "@/lib/domain/scoring";
import type { Json } from "@/types/database";

import type { Seed } from "./builder";
import type { Evidence } from "./evidence";
import type { VendorSpec } from "./vendors";

export type Model = { modelId: string; version: number; factors: Factor[] };

const spread: Record<FactorKey, number> = {
  security_controls: 3,
  incident_history: -12,
  privacy_controls: 0,
  financial_health: 2,
  operational_resilience: 6,
  compliance_posture: -3,
  sanctions_reputation: -20,
  esg_practices: 8,
  concentration: 0,
};

const evidenceFactor: Partial<Record<Evidence["type"], FactorKey>> = {
  soc2_report: "security_controls",
  iso27001_certificate: "compliance_posture",
  dpa: "privacy_controls",
  continuity_plan: "operational_resilience",
  financial_statement: "financial_health",
  insurance_certificate: "financial_health",
};

/** What changed recently, so "why did the score rise" has a real answer. */
const changes: Record<
  string,
  {
    reason: string;
    ago: number;
    source: string;
    by: "monitoring" | "human";
    values: Partial<Record<FactorKey, number>>;
  }
> = {
  veriforge: {
    reason: "Monitoring event: breach disclosure",
    ago: 6,
    source: "Monitoring: breach disclosure (simulated)",
    by: "monitoring",
    values: { incident_history: 84, security_controls: 58 },
  },
  quillstone: {
    reason: "Critical finding opened",
    ago: 25,
    source: "Assessment finding",
    by: "human",
    values: { incident_history: 62 },
  },
  tidewater: {
    reason: "Repeated service level misses",
    ago: 14,
    source: "Service level records",
    by: "monitoring",
    values: { operational_resilience: 86 },
  },
  ferrow: {
    reason: "Monitoring event: financial downgrade",
    ago: 30,
    source: "Monitoring: financial downgrade (simulated)",
    by: "monitoring",
    values: { financial_health: 74 },
  },
  cobaltline: {
    reason: "New certificate reviewed",
    ago: 40,
    source: "Certificate review",
    by: "human",
    values: { compliance_posture: 10 },
  },
  marlowe: {
    reason: "Privacy review",
    ago: 35,
    source: "Privacy review",
    by: "human",
    values: { privacy_controls: 68 },
  },
};

const scoredStatuses = [
  "in_assessment",
  "pending_approval",
  "approved",
  "approved_with_conditions",
  "active",
  "under_review",
  "suspended",
  "offboarding",
  "offboarded",
];
const hasHistory = ["active", "under_review", "suspended", "offboarding", "offboarded"];

// vendor, key, title, domain, severity, status, source, due
const findingPlan = [
  [
    "quillstone",
    "export",
    "Payroll export files are shared without encryption",
    "security",
    "critical",
    "open",
    "manual",
    10,
  ],
  [
    "tidewater",
    "sla",
    "Service level missed in four of the last six months",
    "resilience",
    "high",
    "remediation",
    "monitoring",
    20,
  ],
  [
    "veriforge",
    "token",
    "Session tokens exposed in a disclosed incident",
    "security",
    "high",
    "open",
    "monitoring",
    7,
  ],
  [
    "cobaltline",
    "restore",
    "Backup restoration has not been tested this year",
    "resilience",
    "medium",
    "accepted",
    "manual",
    60,
  ],
  [
    "ferrow",
    "rating",
    "Supplier credit rating lowered",
    "financial",
    "medium",
    "open",
    "monitoring",
    30,
  ],
  [
    "tessellate",
    "cert",
    "ISO/IEC 27001 certificate has expired",
    "compliance",
    "medium",
    "open",
    "rules",
    14,
  ],
  [
    "parallax",
    "statement",
    "Security statement names no encryption standard",
    "security",
    "high",
    "draft",
    "rules",
    21,
  ],
  [
    "halcyon",
    "retention",
    "Recordings are retained longer than requested",
    "privacy",
    "medium",
    "open",
    "manual",
    25,
  ],
  [
    "orchard",
    "accounts",
    "Inactive user accounts were not reviewed",
    "security",
    "low",
    "closed",
    "manual",
    -40,
  ],
  [
    "marlowe",
    "basis",
    "Lawful basis for enriched contacts is not documented",
    "privacy",
    "medium",
    "remediation",
    "manual",
    18,
  ],
  [
    "aster",
    "subprocessors",
    "Subprocessor list is out of date",
    "privacy",
    "medium",
    "open",
    "manual",
    5,
  ],
  [
    "meadowgate",
    "return",
    "Return of archived data is not yet evidenced",
    "privacy",
    "medium",
    "open",
    "manual",
    9,
  ],
] as const;

export function addRisk(
  seed: Seed,
  specs: VendorSpec[],
  vendorIds: Record<string, string>,
  staff: Record<string, string>,
  evidence: Evidence[],
  model: Model,
) {
  const scored = specs.filter((s) => s.risk !== undefined && scoredStatuses.includes(s.status));

  const assessmentIds: Record<string, string> = {};
  for (const spec of scored) {
    const status =
      spec.status === "in_assessment"
        ? "in_progress"
        : spec.status === "pending_approval"
          ? "pending_review"
          : "completed";
    const decided = status === "completed";
    const row = seed.add("assessments", {
      vendor_id: vendorIds[spec.key],
      title: `${spec.name} due diligence`,
      scope: `${spec.service}: controls, data handling and resilience`,
      trigger: "onboarding",
      status,
      owner_id: staff.risk_analyst,
      due_date: seed.day(decided ? -spec.age - 10 : 10),
      created_at: seed.ago(spec.age + 30),
      ...(decided
        ? {
            decision:
              spec.status === "approved_with_conditions" ? "accept_with_conditions" : "accept",
            decision_rationale: "Residual risk is within appetite with the listed follow-ups.",
            decided_by: staff.approver,
            decided_at: seed.ago(spec.age + 8),
            next_review_date: seed.day(365 - spec.age),
          }
        : {}),
    });
    assessmentIds[spec.key] = row.id;
  }

  const findingIds: Record<string, string> = {};
  for (const [vendor, key, title, domain, severity, status, source, due] of findingPlan) {
    if (!vendorIds[vendor]) continue;
    const doc = evidence.find((e) => e.vendor === vendor);
    const row = seed.add("findings", {
      vendor_id: vendorIds[vendor],
      assessment_id: assessmentIds[vendor] ?? null,
      title,
      domain,
      severity,
      status,
      source,
      description: `${title}. Recorded during review of the supplier.`,
      owner_id: severity === "low" ? staff.procurement : staff.risk_analyst,
      due_date: seed.day(due),
      confidence: source === "manual" ? null : 0.8,
      citation: doc ? { documentId: doc.id, page: 1, quote: doc.pages[0].split("\n")[0] } : null,
      confirmed_by: status === "draft" ? null : staff.risk_analyst,
      created_at: seed.ago(Math.max(3, 30 - due)),
    });
    findingIds[key] = row.id;
    if (status === "open" || status === "remediation") {
      seed.add("remediation_actions", {
        finding_id: row.id,
        title: `Resolve: ${title.toLowerCase()}`,
        owner_id: staff.risk_analyst,
        due_date: seed.day(due),
        status: status === "remediation" ? "in_progress" : "open",
        notes: "Agreed with the supplier contact.",
      });
    }
  }

  const exceptions: Record<string, string> = {};
  const except = (
    vendor: string,
    finding: string,
    rationale: string,
    accepted: boolean,
    expires: number,
  ) => {
    if (!findingIds[finding]) return;
    exceptions[vendor] = seed.add("risk_exceptions", {
      vendor_id: vendorIds[vendor],
      finding_id: findingIds[finding],
      rationale,
      requested_by: staff.risk_analyst,
      accepted_by: accepted ? staff.approver : null,
      expires_at: seed.day(expires),
      status: accepted ? "accepted" : "requested",
    }).id;
  };
  except(
    "cobaltline",
    "restore",
    "A restoration test is scheduled for next quarter; daily backups are verified meanwhile.",
    true,
    90,
  );
  except(
    "marlowe",
    "basis",
    "Enrichment is paused for consumer contacts while the assessment is written.",
    false,
    120,
  );

  const overrides: Record<string, { id: string; score: number; reason: string; status: string }> =
    {};
  const override = (
    vendor: string,
    score: number,
    reason: string,
    status: "approved" | "requested",
  ) => {
    if (!vendorIds[vendor]) return;
    const row = seed.add("score_overrides", {
      vendor_id: vendorIds[vendor],
      score,
      reason,
      requested_by: staff.risk_analyst,
      approved_by: status === "approved" ? staff.approver : null,
      expires_at: seed.day(60),
      status,
    });
    overrides[vendor] = { id: row.id, score, reason, status };
  };
  override(
    "silverfen",
    48,
    "Diverse network paths were verified on site as a compensating control.",
    "approved",
  );
  override("mosaic", 25, "Ticket data was reduced to business contact details only.", "requested");

  if (vendorIds.oakmere) {
    seed.add("screening_matches", {
      vendor_id: vendorIds.oakmere,
      list_name: "Simulated consolidated sanctions list",
      matched_name: "Oakmere Credit Bureaux Holdings (fictitious entry)",
      score: 0.81,
      status: "possible",
      simulated: true,
    });
    seed.add("screening_matches", {
      vendor_id: vendorIds.ferrow,
      list_name: "Simulated consolidated sanctions list",
      matched_name: "Ferrow Freight Partners (fictitious entry)",
      score: 0.62,
      status: "dismissed",
      reason: "Different registration number and country.",
      decided_by: staff.compliance,
      decided_at: seed.ago(200),
      simulated: true,
    });
  }

  const scores: Record<string, number> = {};
  for (const spec of scored) {
    const change = changes[spec.key];
    const keys = (Object.keys(spread) as FactorKey[]).filter((key) => {
      if (spec.status === "in_assessment")
        return ["security_controls", "incident_history", "privacy_controls"].includes(key);
      return !(key === "esg_practices" && spec.name.length % 3 === 0);
    });
    const values: FactorValue[] = [];
    const add = (
      key: FactorKey,
      value: number,
      ago: number,
      source: string,
      by: "monitoring" | "human",
      latest: boolean,
    ) => {
      const doc = latest
        ? evidence.find(
            (e) =>
              e.vendor === spec.key &&
              evidenceFactor[e.type] === key &&
              e.status !== "pending_review",
          )
        : undefined;
      let expires = seed.day(540 - ago);
      if (doc?.expires && doc.expires < expires) expires = doc.expires;
      const row = {
        factor_key: key,
        value,
        source: doc ? doc.title : source,
        observed_at: seed.ago(ago),
        expires_at: expires,
        confidence: 0.9,
      };
      seed.add("risk_factor_values", {
        ...row,
        vendor_id: vendorIds[spec.key],
        evidence_id: doc?.id ?? null,
        proposed_by: by,
        status: "accepted",
      });
      values.push(row);
    };

    const history = hasHistory.includes(spec.status);
    for (const key of keys) {
      const base =
        key === "concentration"
          ? spec.single
            ? 72
            : 18
          : Math.min(95, Math.max(5, spec.risk! + spread[key]));
      const changed = change?.values[key];
      // Without a named change, security drifts a few points between reviews.
      const drift = !change && history && key === "security_controls";
      add(
        key,
        base,
        history ? 220 : 20,
        "Onboarding assessment",
        "human",
        changed === undefined && !drift,
      );
      if (changed !== undefined) add(key, changed, change.ago, change.source, change.by, true);
      else if (drift) add(key, Math.max(5, base - 6), 30, "Periodic review", "human", true);
    }

    const conditions = {
      confirmedSanctions: false,
      openCriticalFinding: findingPlan.some(
        (f) =>
          f[0] === spec.key && f[4] === "critical" && (f[5] === "open" || f[5] === "remediation"),
      ),
      override:
        overrides[spec.key]?.status === "approved"
          ? { score: overrides[spec.key].score, reason: overrides[spec.key].reason }
          : null,
    };
    const record = (
      result: ReturnType<typeof computeScore>,
      asOfValues: FactorValue[],
      used: typeof conditions,
      asOf: string,
      ago: number,
      previous: number | null,
      reason: string,
    ) =>
      seed.add("risk_scores", {
        vendor_id: vendorIds[spec.key],
        model_id: model.modelId,
        model_version: model.version,
        score: result.score,
        level: result.level,
        previous_score: previous,
        reason,
        inputs: {
          formula: FORMULA_VERSION,
          as_of: asOf,
          values: asOfValues,
          conditions: used,
          factors: model.factors,
        } as unknown as NonNullable<Json>,
        breakdown: result.breakdown as unknown as NonNullable<Json>,
        computed_at: seed.ago(ago),
      });

    let previous: number | null = null;
    if (history) {
      const asOf = seed.day(-200);
      const older = values.filter((v) => v.observed_at.slice(0, 10) <= asOf);
      const clean = { confirmedSanctions: false, openCriticalFinding: false, override: null };
      const result = computeScore(model.factors, older, clean, asOf);
      record(result, older, clean, asOf, 200, null, "Onboarding assessment");
      previous = result.score;
    }
    const latest = computeScore(model.factors, values, conditions, seed.today);
    record(
      latest,
      values,
      conditions,
      seed.today,
      1,
      previous,
      change?.reason ?? (history ? "Periodic review" : "Onboarding assessment"),
    );
    scores[spec.key] = latest.score;
  }

  // A proposed value a reviewer can accept or reject; it is not part of any score until then.
  if (vendorIds.parallax) {
    seed.add("risk_factor_values", {
      vendor_id: vendorIds.parallax,
      factor_key: "compliance_posture",
      value: 55,
      confidence: 0.6,
      source: "Supplier security statement",
      proposed_by: "rules",
      status: "proposed",
      observed_at: seed.ago(2),
    });
  }

  for (const row of seed.rows.assessments ?? []) {
    if (row.status !== "completed") continue;
    const spec = scored.find((s) => vendorIds[s.key] === row.vendor_id)!;
    const current = (seed.rows.risk_factor_values ?? []).filter(
      (v) => v.vendor_id === row.vendor_id && v.status === "accepted",
    );
    row.inherent_score = seed.rows.vendors!.find((v) => v.id === row.vendor_id)!.inherent_score;
    row.control_effectiveness =
      100 - Math.round(current.reduce((sum, v) => sum + v.value, 0) / current.length);
    row.residual_score = scores[spec.key];
  }

  // Open follow-up reviews for the two vendors whose position changed.
  for (const [vendor, trigger, title] of [
    ["veriforge", "monitoring_event", "Reassessment after breach disclosure"],
    ["aster", "schedule", "Annual review"],
  ] as const) {
    if (!vendorIds[vendor]) continue;
    seed.add("assessments", {
      vendor_id: vendorIds[vendor],
      title,
      trigger,
      status: "in_progress",
      owner_id: staff.risk_analyst,
      due_date: seed.day(10),
      scope: "Targeted review",
      created_at: seed.ago(5),
    });
  }

  return { assessmentIds, findingIds, exceptions, overrides, scores };
}
