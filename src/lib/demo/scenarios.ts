/** Workflows A to J from the specification. The steps follow the design until each screen has been walked through. */
export type Scenario = { id: string; title: string; href: string; page: string; steps: string[] };

export const scenarios: Scenario[] = [
  {
    id: "A",
    title: "Set up the workspace",
    href: "/app/settings",
    page: "Settings",
    steps: [
      "Choose an industry.",
      "Set the risk appetite.",
      "Review the approval policy and save.",
    ],
  },
  {
    id: "B",
    title: "Onboard a vendor",
    href: "/app/intake",
    page: "Intake Requests",
    steps: [
      "Raise a request for a new vendor.",
      "Check the duplicate and screening results and the tier.",
      "Switch to an approver in the header and decide it from My Tasks.",
    ],
  },
  {
    id: "C",
    title: "Answer as the vendor",
    href: "/app/questionnaires",
    page: "Questionnaires",
    steps: [
      "Open a sent questionnaire and create a portal link.",
      "Open the link in another tab, answer and upload a file.",
      "Back in the workspace, check the AI prefill, ask for clarification, then accept.",
    ],
  },
  {
    id: "D",
    title: "Assess and accept a risk",
    href: "/app/assessments",
    page: "Risk Assessments",
    steps: [
      "Draft findings and confirm one.",
      "Read the score's factors and assign remediation.",
      "Request an exception, then switch staff member to approve it.",
    ],
  },
  {
    id: "E",
    title: "Read a contract",
    href: "/app/contracts",
    page: "Contracts",
    steps: [
      "Upload a sample contract.",
      "Verify the cited fields.",
      "Find the clause deviation and the missing clause, then create obligations and a renewal.",
    ],
  },
  {
    id: "F",
    title: "Catch a renewal",
    href: "/app/renewals",
    page: "Renewals",
    steps: [
      "Open the auto-renewal whose notice deadline is close.",
      "Read the review pack and record a decision.",
      "Draft the notice, approve it and send it in simulation.",
    ],
  },
  {
    id: "G",
    title: "Simulate a breach",
    href: "/app/monitoring",
    page: "Monitoring",
    steps: [
      "Run a breach event in the simulator.",
      "See the score change and the new reassessment and tasks.",
      "Replay the event: nothing changes.",
    ],
  },
  {
    id: "H",
    title: "Ask about spend",
    href: "/app/command",
    page: "AI Command Center",
    steps: [
      "Ask where spend is concentrated.",
      "Check the cited records and period.",
      "Carry out one permitted action and verify it.",
    ],
  },
  {
    id: "I",
    title: "Offboard a vendor",
    href: "/app/vendors",
    page: "Vendors",
    steps: [
      "Open an active vendor and start offboarding.",
      "Add access removal and data return evidence.",
      "Revoke portal links and close with the audit pack.",
    ],
  },
  {
    id: "J",
    title: "Check isolation",
    href: "/demo-admin",
    page: "Admin demo",
    steps: [
      "Switch to the second tenant: its vendors, contracts and spend are separate.",
      "Copy a record address, then open it in a private window: that session gets its own workspace and cannot reach yours.",
    ],
  },
];
