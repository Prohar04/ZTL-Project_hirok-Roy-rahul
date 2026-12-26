/** The factor keys every industry pack weights. Modules that propose values use these. */
export const factorKeys = [
  "security_controls", "incident_history", "privacy_controls", "financial_health", "operational_resilience",
  "compliance_posture", "sanctions_reputation", "esg_practices", "concentration",
] as const;
export type FactorKey = (typeof factorKeys)[number];
