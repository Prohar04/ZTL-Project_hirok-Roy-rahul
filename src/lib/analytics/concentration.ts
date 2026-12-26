import { total } from "./spend";

export type VendorFacts = { id: string; name: string; tier: string | null; single_source: boolean; status: string };
export type Relationship = { vendor_id: string; related_name: string; relationship: string };

const gone = ["rejected", "offboarded"];

/** Where supply depends on few companies: top vendors, single sources and shared fourth parties. */
export function concentrationOf(spend: { vendor_id: string; amount: number }[], vendors: VendorFacts[], relationships: Relationship[]) {
  const all = total(spend);
  const byVendor = new Map<string, { amount: number }[]>();
  for (const row of spend) byVendor.set(row.vendor_id, [...(byVendor.get(row.vendor_id) ?? []), row]);
  const named = new Map(vendors.map((v) => [v.id, v]));
  const ranked = [...byVendor]
    .map(([vendorId, rows]) => {
      const amount = total(rows);
      return { vendorId, name: named.get(vendorId)?.name ?? "Unknown vendor", amount, share: all ? amount / all : 0 };
    })
    .sort((a, b) => b.amount - a.amount);

  const active = vendors.filter((v) => !gone.includes(v.status));
  const providers = new Map<string, { name: string; types: Set<string>; vendors: Map<string, VendorFacts> }>();
  for (const link of relationships) {
    const vendor = active.find((v) => v.id === link.vendor_id);
    if (!vendor) continue;
    const key = link.related_name.trim().toLowerCase();
    const provider = providers.get(key) ?? { name: link.related_name.trim(), types: new Set<string>(), vendors: new Map<string, VendorFacts>() };
    provider.types.add(link.relationship);
    provider.vendors.set(vendor.id, vendor);
    providers.set(key, provider);
  }

  return {
    totalSpend: all,
    topVendors: ranked,
    topFiveShare: ranked.slice(0, 5).reduce((sum, v) => sum + v.share, 0),
    /** Herfindahl-Hirschman index on 0-10,000; above 2,500 is conventionally "highly concentrated". */
    hhi: Math.round(ranked.reduce((sum, v) => sum + (v.share * 100) ** 2, 0)),
    singleSource: active
      .filter((v) => v.single_source)
      .map((v) => ({ vendorId: v.id, name: v.name, tier: v.tier, spend: ranked.find((r) => r.vendorId === v.id)?.amount ?? 0 }))
      .sort((a, b) => b.spend - a.spend),
    sharedProviders: [...providers.values()]
      .filter((p) => p.vendors.size > 1)
      .map((p) => ({ name: p.name, relationships: [...p.types], vendors: [...p.vendors.values()].map((v) => ({ id: v.id, name: v.name, tier: v.tier })) }))
      .sort((a, b) => b.vendors.length - a.vendors.length),
  };
}
