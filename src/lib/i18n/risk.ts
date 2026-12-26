/** Interface text for risk assessments, monitoring and automations. */
export const risk = {
  restricted: "Your current role cannot see this. Switch role in the header.",
  assessments: {
    title: "Risk assessments", description: "Scores come from a fixed, versioned formula. AI may draft findings and propose values; people decide.",
    heatMap: "Heat map", heatMapHint: "Vendors by tier and current risk level. Select a number to filter the portfolio.",
    reviews: "Reviews due", reviewsHint: "Next review date within 30 days.", noReviews: "No review is due in the next 30 days",
    list: "Assessments", noAssessments: "No assessments yet", portfolio: "Portfolio",
  },
  panel: {
    score: "Risk score", noScore: "This vendor has not been scored yet", factors: "Factors", history: "Score history",
    findings: "Findings", noFindings: "No findings recorded", screening: "Sanctions screening", screeningHint: "Simulated list. A match stays possible until a person decides.",
    noMatches: "No screening matches", assessments: "Assessments", proposals: "Proposed values awaiting review",
    whatIf: "What-if simulation", whatIfHint: "Hypothetical values only. Nothing here is saved or changes the score.",
  },
  monitoring: {
    title: "Monitoring", description: "One pipeline for every signal: verify, match the vendor, rescore, act and notify.",
    simulator: "Monitoring event simulator", simulatorHint: "Invented events that run the same pipeline as a signed provider webhook.",
    events: "Events", noEvents: "No events yet. Simulate one above.", deliveries: "Delivery log", noDeliveries: "Nothing delivered yet",
    webhook: "Provider webhook", webhookOff: "Not configured. Set WEBHOOK_SECRET and SUPABASE_SECRET_KEY on the server to accept signed deliveries.",
    webhookOn: "Accepting signed deliveries.",
  },
  automations: {
    title: "Automations", description: "Trigger, condition, action. Rules run with the same permissions as people and never approve, score or send anything.",
    rules: "Rules", noRules: "No rules yet", log: "Execution log", noLog: "No rule has run yet",
  },
} as const;
