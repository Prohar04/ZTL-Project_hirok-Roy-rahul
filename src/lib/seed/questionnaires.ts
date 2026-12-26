/** Two original questionnaires and assignments at every stage. Versions are published after the questions exist. */
import type { Seed } from "./builder";
import type { Evidence } from "./evidence";

type Question = {
  key: string;
  section: string;
  text: string;
  type: "yes_no" | "text" | "choice" | "number" | "date";
  weight?: number;
  required?: boolean;
  options?: string[];
  condition?: { key: string; equals: string };
  evidence?: string;
  controls?: [string, string][];
  /** Sample answer used for completed assignments. */
  answer: string;
};

const security: Question[] = [
  {
    key: "mfa",
    section: "Access",
    text: "Do all of your people who can reach our data sign in with multi-factor authentication?",
    type: "yes_no",
    weight: 3,
    controls: [
      ["ISO/IEC 27001", "A.8.5"],
      ["SOC 2", "CC6.1"],
    ],
    answer: "yes",
  },
  {
    key: "sso",
    section: "Access",
    text: "Can our users sign in through our own identity provider?",
    type: "yes_no",
    required: false,
    controls: [["SOC 2", "CC6.1"]],
    answer: "yes",
  },
  {
    key: "leavers",
    section: "Access",
    text: "How quickly is access removed when someone leaves, and how do you check that it happened?",
    type: "text",
    weight: 2,
    controls: [["ISO/IEC 27001", "A.5.18"]],
    answer: "Access is removed on the leaving date through the HR system and reconciled monthly.",
  },
  {
    key: "encrypted",
    section: "Data protection",
    text: "Is our data encrypted wherever it is stored, including backups?",
    type: "yes_no",
    weight: 3,
    controls: [
      ["ISO/IEC 27001", "A.8.24"],
      ["GDPR", "Art. 32"],
    ],
    answer: "yes",
  },
  {
    key: "keys",
    section: "Data protection",
    text: "Who manages the encryption keys?",
    type: "choice",
    options: ["Supplier", "Customer", "Shared"],
    condition: { key: "encrypted", equals: "yes" },
    answer: "Supplier",
  },
  {
    key: "assurance",
    section: "Assurance",
    text: "Do you hold a current independent assurance report or security certificate that covers this service?",
    type: "yes_no",
    weight: 3,
    evidence: "soc2_report",
    controls: [["SOC 2", "CC4.1"]],
    answer: "yes",
  },
  {
    key: "pentest",
    section: "Assurance",
    text: "Has an independent penetration test of this service finished within the last twelve months?",
    type: "yes_no",
    weight: 3,
    evidence: "pentest_report",
    controls: [["ISO/IEC 27001", "A.8.8"]],
    answer: "yes",
  },
  {
    key: "pentest_date",
    section: "Assurance",
    text: "On what date did the most recent penetration test finish?",
    type: "date",
    condition: { key: "pentest", equals: "yes" },
    answer: "2026-05-14",
  },
  {
    key: "incident",
    section: "Incidents",
    text: "Has a security incident affected customer data in your organisation during the last two years?",
    type: "yes_no",
    weight: 2,
    controls: [["ISO/IEC 27001", "A.5.24"]],
    answer: "no",
  },
  {
    key: "incident_detail",
    section: "Incidents",
    text: "Describe what happened, who was affected and what you changed afterwards.",
    type: "text",
    condition: { key: "incident", equals: "yes" },
    answer: "A phishing attempt reached one mailbox; no customer data left the service.",
  },
  {
    key: "notify_hours",
    section: "Incidents",
    text: "Within how many hours would you tell us about an incident affecting our data?",
    type: "number",
    weight: 3,
    controls: [["GDPR", "Art. 33"]],
    answer: "24",
  },
  {
    key: "recovery_hours",
    section: "Resilience",
    text: "What recovery time, in hours, did your last continuity exercise achieve?",
    type: "number",
    weight: 2,
    evidence: "continuity_plan",
    controls: [["ISO/IEC 27001", "A.5.30"]],
    answer: "4",
  },
];

const privacy: Question[] = [
  {
    key: "categories",
    section: "Processing",
    text: "Which kinds of personal data will you handle for us?",
    type: "text",
    weight: 2,
    controls: [["GDPR", "Art. 30"]],
    answer: "Names, business email addresses and job titles.",
  },
  {
    key: "countries",
    section: "Processing",
    text: "From which countries can our data be stored or accessed?",
    type: "text",
    weight: 2,
    controls: [["GDPR", "Art. 44"]],
    answer: "Ireland and the United Kingdom.",
  },
  {
    key: "subprocessors",
    section: "Subprocessors",
    text: "Will any other company handle our data on your behalf?",
    type: "yes_no",
    weight: 2,
    controls: [["GDPR", "Art. 28"]],
    answer: "yes",
  },
  {
    key: "subprocessor_list",
    section: "Subprocessors",
    text: "Name each of those companies, what it does and where it operates.",
    type: "text",
    condition: { key: "subprocessors", equals: "yes" },
    answer: "Stratusfold Hosting, infrastructure, Ireland.",
  },
  {
    key: "dpa",
    section: "Agreements",
    text: "Will you sign a data processing agreement before receiving any personal data?",
    type: "yes_no",
    weight: 3,
    evidence: "dpa",
    controls: [["GDPR", "Art. 28"]],
    answer: "yes",
  },
  {
    key: "retention_days",
    section: "Retention",
    text: "For how many days do you keep our data after the contract ends?",
    type: "number",
    weight: 2,
    controls: [["ISO/IEC 27001", "A.8.10"]],
    answer: "30",
  },
  {
    key: "requests",
    section: "Rights",
    text: "Can you help us answer a person's access or deletion request within ten working days?",
    type: "yes_no",
    controls: [["GDPR", "Art. 15"]],
    answer: "yes",
  },
];

type Template = { id: string; versionId: string; questions: (Question & { id: string })[] };

function addTemplate(
  seed: Seed,
  name: string,
  domain: string,
  description: string,
  questions: Question[],
): Template {
  const template = seed.add("questionnaire_templates", { name, domain, description });
  // Inserted as draft; the seed writer publishes it once the questions are stored.
  const version = seed.add("questionnaire_versions", {
    template_id: template.id,
    version: 1,
    status: "draft",
  });
  const rows = questions.map((q, position) => {
    const row = seed.add("questions", {
      version_id: version.id,
      key: q.key,
      section: q.section,
      position: position + 1,
      text: q.text,
      type: q.type,
      options: q.options ?? [],
      weight: q.weight ?? 1,
      required: q.required ?? true,
      condition: q.condition ?? null,
      evidence_type: q.evidence ?? null,
    });
    for (const [framework, control_ref] of q.controls ?? [])
      seed.add("control_mappings", { question_id: row.id, framework, control_ref });
    return { ...q, id: row.id };
  });
  return { id: template.id, versionId: version.id, questions: rows };
}

export function addTemplates(seed: Seed): [Template, Template] {
  return [
    addTemplate(
      seed,
      "Information security due diligence",
      "security",
      "Access, data protection, assurance, incidents and resilience.",
      security,
    ),
    addTemplate(
      seed,
      "Privacy and data protection",
      "privacy",
      "What personal data is processed, where and by whom.",
      privacy,
    ),
  ];
}

export function addQuestionnaires(
  seed: Seed,
  vendorIds: Record<string, string>,
  names: Record<string, string>,
  evidence: Evidence[],
  staff: Record<string, string>,
  assessmentIds: Record<string, string>,
) {
  const [sec, priv] = addTemplates(seed);
  const soc2 = evidence.find((e) => e.vendor === "halcyon" && e.type === "soc2_report")!;
  const citation = (quote: string) => ({ documentId: soc2.id, page: 1, quote });

  const assign = (
    vendor: string,
    template: Template,
    status: "sent" | "in_progress" | "submitted" | "clarification" | "accepted",
    due: number,
    answerUpTo: number,
  ) => {
    const row = seed.add("questionnaire_assignments", {
      vendor_id: vendorIds[vendor],
      version_id: template.versionId,
      assessment_id: assessmentIds[vendor] ?? null,
      title: `${template === sec ? "Security" : "Privacy"} questionnaire - ${names[vendor]}`,
      status,
      due_date: seed.day(due),
      assigned_by: staff.risk_analyst,
      submitted_at:
        status === "submitted" || status === "clarification" || status === "accepted"
          ? seed.ago(status === "accepted" ? 90 : 2)
          : null,
      accepted_at: status === "accepted" ? seed.ago(85) : null,
      accepted_by: status === "accepted" ? staff.risk_analyst : null,
      created_at: seed.ago(status === "accepted" ? 110 : 14),
    });
    for (const question of template.questions.slice(0, answerUpTo)) {
      const suggestion = vendor === "halcyon" && question.key === "sso";
      const contradiction = vendor === "halcyon" && question.key === "mfa";
      seed.add("answers", {
        assignment_id: row.id,
        question_id: question.id,
        value: suggestion ? null : question.answer,
        ai_value: suggestion ? "yes" : null,
        ai_confidence: suggestion ? 0.82 : null,
        ai_citation: suggestion
          ? citation("Single sign-on through a customer identity provider is supported.")
          : null,
        ai_status: suggestion ? "unconfirmed" : "none",
        flags: contradiction
          ? [
              {
                type: "contradiction",
                message:
                  "The assurance report records administrator accounts without multi-factor authentication.",
                ...citation(
                  "Exception noted: two administrator accounts did not use multi-factor authentication.",
                ),
              },
            ]
          : [],
      });
    }
    return { ...row, title: row.title, due: seed.day(due) };
  };

  const assignments = {
    halcyon: assign("halcyon", sec, "submitted", 3, sec.questions.length),
    parallax: assign("parallax", sec, "in_progress", 7, 5),
    junipero: assign("junipero", priv, "sent", -4, 0),
    wrenfield: assign("wrenfield", priv, "clarification", 5, priv.questions.length),
    veriforge: assign("veriforge", sec, "accepted", -90, sec.questions.length),
    aster: assign("aster", priv, "accepted", -95, priv.questions.length),
  };

  const retention = priv.questions.find((q) => q.key === "retention_days")!;
  seed.add("comments", {
    assignment_id: assignments.wrenfield.id,
    question_id: retention.id,
    author_kind: "staff",
    author_name: "Priya Nair",
    body: "Your agreement mentions 90 days. Please confirm which retention period applies.",
    is_clarification: true,
    created_at: seed.ago(2),
  });
  seed.add("comments", {
    assignment_id: assignments.wrenfield.id,
    question_id: retention.id,
    author_kind: "vendor",
    author_name: names.wrenfield,
    body: "We are checking with our engineering team and will update the answer.",
    created_at: seed.ago(1),
  });

  return { assignments, versionIds: [sec.versionId, priv.versionId] };
}
