/** Simulation: a stable, invented security rating per name. No provider is contacted. */
export function getRating(name: string) {
  const seed = [...name].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 997, 7);
  const riskValue = 20 + (seed % 55);
  return { riskValue, grade: riskValue < 35 ? "A" : riskValue < 55 ? "B" : "C", simulated: true as const };
}

export function subscribeVendor(name: string) {
  return { name, subscribed: true, simulated: true as const };
}
