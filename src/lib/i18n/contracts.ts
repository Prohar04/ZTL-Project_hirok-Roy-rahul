export const contractsText = {
  notLegalAdvice: "Extracted terms and playbook comparisons are an aid for reviewers, not legal advice.",
  contracts: { title: "Contracts", description: "Upload an agreement, check what was read from it, and compare it with your clause playbook." },
  playbook: { title: "Clause playbook", description: "Your preferred, acceptable and unacceptable positions. Phrases or regular expressions, one per line." },
  renewals: { title: "Renewals", description: "Notice deadlines computed from contract dates. Decide before the deadline passes." },
  reports: { title: "Reports", description: "Drafts built from workspace records, each citing its sources. Approval comes before anything leaves the platform." },
  missed: "The notice deadline has passed",
  willRenew: "This contract renews automatically and notice can no longer be given for this term.",
  unverified: "Dates not verified",
  unverifiedHelp: "Confirm the end date, notice period and automatic renewal on the contract before relying on this deadline.",
  noSend: "Sending is a simulation: nothing is delivered to anyone.",
} as const;
