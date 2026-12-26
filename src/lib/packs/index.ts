/**
 * Industry packs: factor weights, required documents and review cadence. Framework names are
 * reference mappings that help a reviewer find the matching control; they never claim compliance.
 */
import type { Factor } from "@/lib/domain/scoring";
import type { FactorKey } from "@/lib/domain/factors";
import { factorKeys } from "@/lib/domain/factors";
import type { Db } from "@/lib/supabase/server";

export const industries = [
  "financial_services",
  "healthcare",
  "saas",
  "manufacturing",
  "retail",
  "public_sector",
  "general",
] as const;
export type Industry = (typeof industries)[number];

type Tier = "critical" | "high" | "medium" | "low";
export type IndustryPack = {
  label: string;
  weights: Record<FactorKey, number>;
  requiredDocuments: Record<Tier, string[]>;
  reviewCadenceMonths: Record<Tier, number>;
  frameworks: string[];
};

const factorInfo: Record<FactorKey, { label: string; domain: string; evidence: string[] }> = {
  security_controls: {
    label: "Security controls",
    domain: "security",
    evidence: ["soc2_report", "iso27001_certificate", "pentest_report"],
  },
  incident_history: { label: "Incident history", domain: "security", evidence: [] },
  privacy_controls: {
    label: "Privacy controls",
    domain: "privacy",
    evidence: ["dpa", "privacy_policy"],
  },
  financial_health: {
    label: "Financial health",
    domain: "financial",
    evidence: ["financial_statement", "insurance_certificate"],
  },
  operational_resilience: {
    label: "Operational resilience",
    domain: "resilience",
    evidence: ["continuity_plan"],
  },
  compliance_posture: {
    label: "Compliance posture",
    domain: "compliance",
    evidence: ["iso27001_certificate", "soc2_report"],
  },
  sanctions_reputation: { label: "Sanctions and reputation", domain: "sanctions", evidence: [] },
  esg_practices: { label: "ESG practices", domain: "esg", evidence: ["esg_report"] },
  concentration: { label: "Concentration", domain: "concentration", evidence: [] },
};

const weights = (...w: number[]) =>
  Object.fromEntries(factorKeys.map((key, i) => [key, w[i]])) as Record<FactorKey, number>;
const docs = (critical: string[], high: string[], medium: string[], low: string[]) => ({
  critical,
  high,
  medium,
  low,
});
const cadence = (critical: number, high: number, medium: number, low: number) => ({
  critical,
  high,
  medium,
  low,
});

// Weight order follows factorKeys: security, incidents, privacy, financial, resilience, compliance, sanctions, esg, concentration.
export const industryPacks: Record<Industry, IndustryPack> = {
  financial_services: {
    label: "Financial services",
    weights: weights(20, 12, 12, 12, 16, 12, 8, 3, 5),
    requiredDocuments: docs(
      [
        "soc2_report",
        "pentest_report",
        "continuity_plan",
        "financial_statement",
        "insurance_certificate",
        "dpa",
      ],
      ["soc2_report", "continuity_plan", "financial_statement", "dpa"],
      ["iso27001_certificate", "insurance_certificate"],
      [],
    ),
    reviewCadenceMonths: cadence(6, 12, 24, 36),
    frameworks: [
      "DORA (ICT third-party risk)",
      "EBA outsourcing guidelines",
      "ISO/IEC 27001",
      "SOC 2",
      "GDPR",
    ],
  },
  healthcare: {
    label: "Healthcare",
    weights: weights(18, 12, 22, 8, 14, 14, 6, 2, 4),
    requiredDocuments: docs(
      ["soc2_report", "dpa", "pentest_report", "continuity_plan", "insurance_certificate"],
      ["soc2_report", "dpa", "continuity_plan"],
      ["dpa", "privacy_policy"],
      [],
    ),
    reviewCadenceMonths: cadence(6, 12, 24, 36),
    frameworks: ["HIPAA Security Rule", "HITRUST CSF", "ISO/IEC 27001", "SOC 2", "GDPR"],
  },
  saas: {
    label: "Software and SaaS",
    weights: weights(24, 14, 16, 8, 14, 10, 6, 2, 6),
    requiredDocuments: docs(
      ["soc2_report", "pentest_report", "dpa", "continuity_plan"],
      ["soc2_report", "dpa"],
      ["privacy_policy"],
      [],
    ),
    reviewCadenceMonths: cadence(6, 12, 24, 36),
    frameworks: ["SOC 2", "ISO/IEC 27001", "NIST CSF", "GDPR"],
  },
  manufacturing: {
    label: "Manufacturing",
    weights: weights(12, 8, 6, 18, 22, 10, 8, 8, 8),
    requiredDocuments: docs(
      ["continuity_plan", "financial_statement", "insurance_certificate", "esg_report"],
      ["continuity_plan", "financial_statement", "insurance_certificate"],
      ["insurance_certificate"],
      [],
    ),
    reviewCadenceMonths: cadence(6, 12, 24, 36),
    frameworks: ["ISO 9001", "ISO 22301", "ISO/IEC 27001", "IEC 62443"],
  },
  retail: {
    label: "Retail and consumer",
    weights: weights(18, 12, 16, 12, 14, 10, 8, 6, 4),
    requiredDocuments: docs(
      ["soc2_report", "pentest_report", "continuity_plan", "financial_statement", "dpa"],
      ["soc2_report", "dpa", "insurance_certificate"],
      ["privacy_policy", "insurance_certificate"],
      [],
    ),
    reviewCadenceMonths: cadence(6, 12, 24, 36),
    frameworks: ["PCI DSS", "ISO/IEC 27001", "SOC 2", "GDPR", "CCPA"],
  },
  public_sector: {
    label: "Public sector",
    weights: weights(18, 10, 14, 10, 14, 18, 10, 4, 2),
    requiredDocuments: docs(
      [
        "iso27001_certificate",
        "pentest_report",
        "continuity_plan",
        "financial_statement",
        "insurance_certificate",
        "dpa",
      ],
      ["iso27001_certificate", "continuity_plan", "dpa"],
      ["insurance_certificate", "privacy_policy"],
      [],
    ),
    reviewCadenceMonths: cadence(6, 12, 18, 36),
    frameworks: ["NIST SP 800-161", "ISO/IEC 27001", "Cyber Essentials", "NIS2", "GDPR"],
  },
  general: {
    label: "General",
    weights: weights(20, 12, 14, 12, 14, 12, 8, 4, 4),
    requiredDocuments: docs(
      ["soc2_report", "continuity_plan", "financial_statement", "insurance_certificate"],
      ["soc2_report", "insurance_certificate"],
      ["insurance_certificate"],
      [],
    ),
    reviewCadenceMonths: cadence(12, 12, 24, 36),
    frameworks: ["ISO/IEC 27001", "SOC 2", "GDPR"],
  },
};

export function packFactors(industry: Industry): (Factor & { evidence_types: string[] })[] {
  return factorKeys.map((key) => ({
    key,
    label: factorInfo[key].label,
    domain: factorInfo[key].domain,
    weight: industryPacks[industry].weights[key],
    unknown_value: 75,
    evidence_types: factorInfo[key].evidence,
  }));
}

/**
 * Writes a new version of the pack's configuration and risk model and retires the older ones.
 * Older scores keep pointing at the model they were computed with. Existing vendors are flagged for rescoring.
 */
export async function applyPack(db: Db, workspaceId: string, industry: Industry) {
  const pack = industryPacks[industry];
  const check = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
    if (error) throw new Error(`Applying the industry pack failed: ${error.message}`);
    return data;
  };

  const configs = check(
    await db
      .from("industry_configurations")
      .select("version")
      .eq("workspace_id", workspaceId)
      .eq("industry", industry)
      .order("version", { ascending: false })
      .limit(1),
  );
  const models = check(
    await db
      .from("risk_models")
      .select("version")
      .eq("workspace_id", workspaceId)
      .order("version", { ascending: false })
      .limit(1),
  );
  const version = (models?.[0]?.version ?? 0) + 1;
  const modelId = crypto.randomUUID();
  const factors = packFactors(industry);

  // Inactive until its factors exist, so a score is never computed from half a model.
  check(
    await db.from("risk_models").insert({
      id: modelId,
      workspace_id: workspaceId,
      name: `${pack.label} risk model`,
      version,
      industry,
      active: false,
    }),
  );
  check(
    await db
      .from("risk_model_factors")
      .insert(factors.map((f) => ({ ...f, workspace_id: workspaceId, model_id: modelId }))),
  );
  // shortcut: not one transaction, a concurrent score in this gap fails and is retried; move to SQL if that bites
  check(
    await db
      .from("risk_models")
      .update({ active: false })
      .eq("workspace_id", workspaceId)
      .neq("id", modelId),
  );
  check(await db.from("risk_models").update({ active: true }).eq("id", modelId));
  check(
    await db
      .from("industry_configurations")
      .update({ active: false })
      .eq("workspace_id", workspaceId),
  );
  check(
    await db.from("industry_configurations").insert({
      workspace_id: workspaceId,
      industry,
      version: (configs?.[0]?.version ?? 0) + 1,
      active: true,
      required_documents: pack.requiredDocuments,
      review_cadence_months: pack.reviewCadenceMonths,
      framework_mappings: pack.frameworks,
    }),
  );
  check(await db.from("vendors").update({ needs_rescore: true }).eq("workspace_id", workspaceId));

  return { modelId, version, factors };
}
