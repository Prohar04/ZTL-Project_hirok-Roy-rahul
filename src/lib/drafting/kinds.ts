export const draftKinds = ["remediation_request", "renegotiation_brief", "renewal_notice", "termination_notice", "vendor_comparison", "board_report", "audit_pack"] as const;
export type DraftKind = (typeof draftKinds)[number];

export const draftKindLabels: Record<DraftKind, string> = {
  remediation_request: "Remediation request",
  renegotiation_brief: "Renegotiation brief",
  renewal_notice: "Renewal notice",
  termination_notice: "Termination notice",
  vendor_comparison: "Vendor comparison",
  board_report: "Board risk report",
  audit_pack: "Audit pack",
};

/** Sent to the supplier, so they carry no internal assessments. */
export const externalKinds: DraftKind[] = ["remediation_request", "renewal_notice", "termination_notice"];
