export const vendorStatuses = [
  "requested", "screening", "collecting_information", "in_assessment", "pending_approval", "approved",
  "approved_with_conditions", "active", "under_review", "suspended", "rejected", "offboarding", "offboarded",
] as const;
export type VendorStatus = (typeof vendorStatuses)[number];

export const transitions: Record<VendorStatus, readonly VendorStatus[]> = {
  requested: ["screening", "rejected"],
  screening: ["collecting_information", "rejected"],
  collecting_information: ["in_assessment", "rejected"],
  in_assessment: ["pending_approval", "collecting_information", "rejected"],
  pending_approval: ["approved", "approved_with_conditions", "rejected", "in_assessment"],
  approved: ["active", "offboarding"],
  approved_with_conditions: ["active", "offboarding"],
  active: ["under_review", "suspended", "offboarding"],
  under_review: ["active", "suspended", "offboarding"],
  suspended: ["under_review", "active", "offboarding"],
  rejected: ["requested"],
  offboarding: ["offboarded", "active"],
  offboarded: [],
};

export function canTransition(from: string, to: string): boolean {
  return transitions[from as VendorStatus]?.includes(to as VendorStatus) ?? false;
}

/** Transitions that only an approval decision may make; no screen offers them as a button. */
export const approvalOnly: readonly string[] = ["approved", "approved_with_conditions", "pending_approval"];
