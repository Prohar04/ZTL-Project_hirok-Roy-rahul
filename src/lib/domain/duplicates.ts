export function normalizeDomain(website: string | null | undefined): string | null {
  if (!website?.trim()) return null;
  const host = website.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split(/[/?#:]/)[0].replace(/^www\./, "");
  return host.includes(".") ? host : null;
}

const normal = (value: string | null | undefined) => value?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? "";
const normalName = (name: string) => normal(name.replace(/\b(inc|llc|ltd|limited|gmbh|plc|corp|co|sa|bv|ag)\b\.?/gi, ""));

export type Identity = { name: string; website?: string | null; domain?: string | null; registration_number?: string | null; tax_id?: string | null };

/** Reports likely duplicates and why. Never merges anything. */
export function findDuplicates<T extends Identity & { id: string }>(candidate: Identity, existing: T[]) {
  const domain = normalizeDomain(candidate.website);
  return existing.flatMap((vendor) => {
    const reasons: string[] = [];
    if (domain && normalizeDomain(vendor.domain ?? vendor.website) === domain) reasons.push("Same web domain");
    if (normal(candidate.registration_number) && normal(candidate.registration_number) === normal(vendor.registration_number)) reasons.push("Same registration number");
    if (normal(candidate.tax_id) && normal(candidate.tax_id) === normal(vendor.tax_id)) reasons.push("Same tax ID");
    if (normalName(candidate.name) && normalName(candidate.name) === normalName(vendor.name)) reasons.push("Same name");
    return reasons.length ? [{ id: vendor.id, name: vendor.name, reasons }] : [];
  });
}
