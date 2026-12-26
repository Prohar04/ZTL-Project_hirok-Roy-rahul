/** Interface text. Add a sibling file with the same shape to support another language. */
export const en = {
  product: "VendorOS",
  tagline: "Every supplier, governed from intake to offboarding.",
  noAccount: "No account needed. Your workspace lives in this browser only: clearing browser data or changing device loses it.",
  nav: {
    groups: { work: "Work", vendors: "Vendors", risk: "Risk", commercial: "Commercial", insight: "Insight", govern: "Govern", workspace: "Workspace" },
    overview: "Overview", command: "AI Command Center", knowledge: "Knowledge & Memory", tasks: "My Tasks", intake: "Intake Requests", vendors: "Vendors",
    onboarding: "Onboarding", assessments: "Risk Assessments", questionnaires: "Questionnaires", evidence: "Evidence",
    contracts: "Contracts", renewals: "Renewals", monitoring: "Monitoring", spend: "Procurement & Spend",
    analytics: "Supplier Analytics", reports: "Reports", automations: "Automations", autonomy: "AI Autonomy Center",
    integrations: "Integrations", audit: "Audit Log", team: "Team", settings: "Settings",
  },
  roles: {
    owner: "Owner", procurement: "Procurement", risk_analyst: "Risk Analyst", compliance: "Compliance",
    legal: "Legal", finance: "Finance", approver: "Approver", requester: "Requester",
  },
  actions: { save: "Save", cancel: "Cancel", confirm: "Confirm", export: "Export CSV", search: "Search", saveView: "Save view", clear: "Clear filters" },
  states: {
    empty: "Nothing here yet", noMatches: "No records match these filters", loading: "Loading",
    restricted: "Your current role cannot see this. Switch role in the header.",
  },
} as const;

const labels: Record<string, string> = {
  iso27001_certificate: "ISO 27001 certificate", soc2_report: "SOC 2 report", dpa: "Data processing agreement", msa: "MSA", sow: "SOW",
  saas: "SaaS", nda: "NDA", esg_report: "ESG report", ai: "AI", pentest_report: "Penetration test report",
  approved_with_conditions: "Approved with conditions", sent_simulated: "Sent (simulation)", simulated_email: "Simulated email",
};

/** Human label for a stored code such as `pending_approval`. */
export function label(value: string | null | undefined): string {
  if (!value) return "—";
  return labels[value] ?? (en.roles as Record<string, string>)[value] ?? value.charAt(0).toUpperCase() + value.slice(1).replaceAll("_", " ");
}
