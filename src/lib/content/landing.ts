/** The vendor lifecycle, in order. Shared by the landing page, /presentation and the pitch deck. */
export const lifecycle = [
  {
    step: "Request",
    detail:
      "Anyone in the business asks for a vendor. Likely duplicates are shown before a second record is made.",
  },
  {
    step: "Screen and tier",
    detail:
      "Data, system access and spend set the inherent risk, and the tier decides how much checking follows.",
  },
  {
    step: "Assess",
    detail:
      "The vendor answers through a private link and uploads evidence. Findings cite the answer or page they came from.",
  },
  {
    step: "Approve",
    detail: "The request follows the approval policy. Nobody can approve what they raised.",
  },
  {
    step: "Contract",
    detail:
      "Terms are extracted with the quoted sentence, compared with your clause playbook and turned into obligations.",
  },
  {
    step: "Watch",
    detail:
      "Expiring evidence, incidents and monitoring events reopen the assessment and recalculate the score.",
  },
  {
    step: "Renew or leave",
    detail:
      "The notice deadline is raised while there is still time. Offboarding closes access and keeps the audit pack.",
  },
];

export const features = [
  {
    name: "A score you can take apart",
    text: "A versioned formula in code, not a model's opinion. Missing or expired evidence counts against the vendor, never for it.",
  },
  {
    name: "Documents that show their source",
    text: "Extracted values and prefilled answers quote the page. They stay unverified until a person confirms them.",
  },
  {
    name: "Questionnaires vendors can finish",
    text: "No vendor account. A link that expires and can be revoked opens only their own tasks.",
  },
  {
    name: "Renewals before the trap",
    text: "Notice deadlines are calculated from contract fields, with alerts at 180, 90, 60 and 30 days by default.",
  },
  {
    name: "Spend next to risk",
    text: "Budgets, quotes, purchase orders and invoices show what a risky or single-source vendor actually costs.",
  },
  {
    name: "Autonomy you set",
    text: "Four levels per agent, vendor tier and kind of action. Decisions that commit the company stay with people, and AI can be paused at once.",
  },
];

export const useCases = [
  {
    who: "Procurement",
    job: "See every request and renewal in one queue, and stop paying off contract.",
  },
  {
    who: "Security and risk",
    job: "Spend review time on the vendors that hold sensitive data, with evidence already sorted.",
  },
  {
    who: "Legal",
    job: "Find the missing clause and the automatic renewal without rereading the whole agreement.",
  },
  {
    who: "Finance",
    job: "Compare budget with committed spend and spot the duplicate invoice before it is paid.",
  },
  { who: "Compliance", job: "Show who decided what, on which evidence and under which policy." },
];

export const pricing = [
  {
    plan: "Demo",
    price: "Free",
    for: "Trying the product with synthetic data",
    includes: "One private workspace per browser, all modules, simulated integrations",
  },
  {
    plan: "Team",
    price: "US$600 a month",
    for: "One procurement or risk team",
    includes: "Up to 150 active vendors, vendor portal, renewals and reports",
  },
  {
    plan: "Organisation",
    price: "US$1,800 a month",
    for: "Several departments and approval chains",
    includes: "Up to 750 active vendors, custom policies and live integrations once built",
  },
];
