/** Sensitivity of each table. tests/unit/content.test.ts fails when a migration adds an unclassified one. */
export const classes = {
  secret: {
    label: "Secret",
    handling: "Server-only or stored only as a hash. Never shown after creation.",
  },
  personal: {
    label: "Personal",
    handling: "Names and business contact details. Removed with the workspace.",
  },
  restricted: {
    label: "Restricted",
    handling:
      "Risk judgements and third-party documents. Hidden from requesters and never shown to vendors.",
  },
  commercial: {
    label: "Commercial",
    handling: "Prices, contracts and spend. Limited to internal or finance roles.",
  },
  internal: { label: "Internal", handling: "Configuration, workflow and reference records." },
} as const;

export type Sensitivity = keyof typeof classes;

const groups: Record<Sensitivity, string> = {
  secret: "config portal_links upload_grants",
  personal:
    "profiles staff workspace_members vendor_contacts audit_events comments notification_events rate_limits",
  restricted:
    "assessments risk_factor_values risk_scores score_overrides findings remediation_actions risk_exceptions evidence_documents answers questionnaire_assignments monitoring_events screening_matches incidents ai_tasks ai_actions ai_approvals ai_memories knowledge_documents knowledge_chunks drafts performance_reviews sla_metrics",
  commercial:
    "contracts contract_versions contract_fields contract_clauses clause_playbooks obligations renewals budgets quotes purchase_orders purchase_order_items invoices spend_records savings_records subscription_records intake_requests",
  internal:
    "workspaces departments organization_profiles industry_configurations vendors vendor_services vendor_identifiers vendor_relationships vendor_status_history risk_models risk_model_factors questionnaire_templates questionnaire_versions questions control_mappings exchange_rates approval_policies approval_requests approval_steps tasks automation_rules automation_executions ai_policies integration_accounts webhook_events idempotency_keys outbox_jobs saved_views ai_spend",
};

export const sensitivityOf: ReadonlyMap<string, Sensitivity> = new Map(
  Object.entries(groups).flatMap(([level, names]) =>
    names.split(" ").map((name) => [name, level as Sensitivity] as const),
  ),
);

const personalColumns = /^(email|phone|author_name|actor_name)$/;

export const isPersonalColumn = (table: string, column: string) =>
  personalColumns.test(column) ||
  (column === "name" && (table === "staff" || table === "vendor_contacts"));
