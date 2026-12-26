import type { Role } from "@/lib/auth/permissions";

/** Mirrors the `money` roles in the database policies: other roles get empty rows, not errors. */
export const spendReaders: readonly Role[] = ["owner", "procurement", "finance", "approver", "risk_analyst"];
export const canReadSpend = (role: Role) => spendReaders.includes(role);
