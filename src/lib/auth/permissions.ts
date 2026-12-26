export const roles = ["owner", "procurement", "risk_analyst", "compliance", "legal", "finance", "approver", "requester"] as const;
export type Role = (typeof roles)[number];

const internal = roles.filter((role) => role !== "requester");

// Server-side authorisation for writes. RLS separately restricts what each role can read.
export const permissions = {
  "workspace.configure": ["owner"],
  "team.manage": ["owner"],
  "intake.create": roles,
  "vendor.edit": ["owner", "procurement", "risk_analyst"],
  "vendor.transition": ["owner", "procurement", "risk_analyst", "compliance"],
  "vendor.offboard": ["owner", "procurement"],
  "approval.decide": internal,
  "task.manage": roles,
  "assessment.manage": ["owner", "risk_analyst", "compliance"],
  "finding.manage": ["owner", "risk_analyst", "compliance"],
  "exception.request": internal,
  "score.override": ["owner", "risk_analyst"],
  "questionnaire.manage": ["owner", "risk_analyst", "compliance", "procurement"],
  "evidence.manage": ["owner", "risk_analyst", "compliance", "procurement"],
  "portal.manage": ["owner", "procurement", "risk_analyst"],
  "contract.manage": ["owner", "legal", "procurement"],
  "renewal.decide": ["owner", "procurement", "legal", "finance"],
  "spend.manage": ["owner", "procurement", "finance"],
  "monitoring.manage": ["owner", "risk_analyst", "compliance"],
  "screening.decide": ["owner", "compliance", "risk_analyst"],
  "automation.manage": ["owner", "risk_analyst", "procurement"],
  "integration.manage": ["owner"],
  "ai.configure": ["owner", "compliance"],
  "ai.use": internal,
  "draft.create": internal,
  "knowledge.manage": ["owner", "compliance", "legal", "risk_analyst"],
  "data.export": ["owner"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof permissions;

export function can(role: Role, permission: Permission): boolean {
  return (permissions[permission] as readonly Role[]).includes(role);
}
