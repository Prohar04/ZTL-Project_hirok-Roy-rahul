/** Invented platform data for /admin. It is never read from, or written to, the database. */
export type AdminTable = { id: string; title: string; head: string[]; rows: string[][] };

export const adminTables: AdminTable[] = [
  {
    id: "workspaces",
    title: "Workspaces",
    head: ["Workspace", "Industry", "Status", "Last seen"],
    rows: [
      ["Northwind Meridian Group (ws_demo_01)", "General", "Active", "Today"],
      ["Harbor Lane Clinics (ws_demo_02)", "Healthcare", "Active", "Yesterday"],
      ["Copperfield Retail (ws_demo_03)", "Retail", "Archived", "41 days ago"],
    ],
  },
  {
    id: "memberships",
    title: "Memberships",
    head: ["Session", "Workspace", "Acting as"],
    rows: [
      ["anon_7f3a", "ws_demo_01", "Owner"],
      ["anon_7f3a", "ws_demo_02", "Owner"],
      ["anon_c21d", "ws_demo_03", "Procurement"],
    ],
  },
  {
    id: "subscriptions",
    title: "Subscriptions",
    head: ["Workspace", "Plan", "Status", "Billing"],
    rows: [
      ["ws_demo_01", "Demo", "Active", "None"],
      ["ws_demo_02", "Demo", "Active", "None"],
      ["ws_demo_03", "Demo", "Closed", "None"],
    ],
  },
  {
    id: "usage",
    title: "Usage and AI cost, last 30 days",
    head: ["Workspace", "Vendors", "Files", "AI calls", "Estimated AI cost"],
    rows: [
      ["ws_demo_01", "31", "18", "142", "US$0.38"],
      ["ws_demo_02", "5", "2", "9", "US$0.02"],
      ["ws_demo_03", "12", "4", "27", "US$0.07"],
    ],
  },
  {
    id: "integrations",
    title: "Integration health",
    head: ["Adapter", "Mode", "Health"],
    rows: [
      ["Screening", "Simulation", "Healthy"],
      ["Notification", "Simulation", "Healthy"],
      ["Company data", "Disconnected", "Not checked"],
      ["AI", "Simulation", "Healthy"],
    ],
  },
  {
    id: "jobs",
    title: "Background jobs",
    head: ["Job", "Workspace", "Status", "Attempts"],
    rows: [
      ["parse_document", "ws_demo_01", "Done", "1"],
      ["parse_document", "ws_demo_02", "Queued", "0"],
      ["parse_document", "ws_demo_03", "Failed: scan needs OCR", "3"],
    ],
  },
  {
    id: "webhooks",
    title: "Failed webhooks",
    head: ["Provider", "Event id", "Reason"],
    rows: [["Simulated ratings feed", "evt_demo_88", "Signature did not match; rejected"]],
  },
  {
    id: "audit",
    title: "Audit inspection",
    head: ["Time (UTC)", "Workspace", "Actor", "Action", "Record"],
    rows: [
      ["2026-12-26 09:14", "ws_demo_01", "Approver", "update", "approval_steps"],
      ["2026-12-26 09:02", "ws_demo_01", "AI", "insert", "findings"],
      ["2026-12-25 16:40", "ws_demo_02", "Vendor", "insert", "evidence_documents"],
    ],
  },
  {
    id: "configuration",
    title: "Configuration",
    head: ["Setting", "Value"],
    rows: [
      ["Idle workspace purge", "30 days"],
      ["Daily AI spend cap", "US$2"],
      ["AI calls per session", "60 an hour"],
      ["New workspaces per IP", "10 an hour"],
      ["Secrets", "Never shown here"],
    ],
  },
];
