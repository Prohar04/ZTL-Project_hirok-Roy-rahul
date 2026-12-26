/** The contract field and clause keys shared by the seed and the contracts module. */
export const contractFieldLabels = {
  parties: "Parties",
  contract_type: "Contract type",
  value: "Contract value",
  currency: "Currency",
  effective_date: "Effective date",
  end_date: "End date",
  auto_renewal: "Automatic renewal",
  notice_period_days: "Notice period (days)",
  termination_rights: "Termination rights",
  liability_cap: "Liability cap",
  indemnities: "Indemnities",
  data_protection: "Data protection",
  breach_notification: "Breach notification",
  audit_rights: "Audit rights",
  sla: "Service levels",
  payment_terms: "Payment terms",
  governing_law: "Governing law",
  obligations: "Key obligations",
} as const;
export type ContractFieldKey = keyof typeof contractFieldLabels;
export const contractFieldKeys = Object.keys(contractFieldLabels) as ContractFieldKey[];

export const clauseTypes = [
  "auto_renewal",
  "termination_rights",
  "liability_cap",
  "indemnities",
  "data_protection",
  "breach_notification",
  "audit_rights",
  "sla",
  "payment_terms",
  "governing_law",
] as const;
export type ClauseType = (typeof clauseTypes)[number];
