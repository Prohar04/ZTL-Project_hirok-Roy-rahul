import { getRating } from "./ratings";

/** Simulation: invented company facts, clearly labelled. No registry or provider is contacted. */
export function lookupCompany(name: string) {
  return { name, registryStatus: "active", simulated: true as const };
}

export function getFinancialSignals(name: string) {
  const { riskValue, grade } = getRating(`${name} finance`);
  return { riskValue, summary: `Simulated company data: financial outlook ${grade}`, simulated: true as const };
}
