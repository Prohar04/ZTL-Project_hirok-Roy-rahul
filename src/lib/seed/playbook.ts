/** Sample clause wording and the playbook that judges it. Patterns are case-insensitive regex sources. */
import type { ClauseType } from "./contract-keys";

export type Variant = "preferred" | "acceptable" | "unacceptable";

type Clause = {
  title: string;
  required: boolean;
  /** `{days}` is replaced with the notice period. Each entry is [sentence, short value]. */
  wording: Record<Variant, [string, string]>;
  position: Record<Variant, string>;
  fallback: string;
  keywords: string[];
  preferredPatterns: string[];
  unacceptablePatterns: string[];
};

export const clauses: Record<ClauseType, Clause> = {
  auto_renewal: {
    title: "Renewal",
    required: true,
    wording: {
      preferred: [
        "This Agreement does not renew automatically; any renewal requires written agreement, and a party that does not intend to renew shall say so at least {days} days before the end of the term.",
        "No automatic renewal",
      ],
      acceptable: [
        "This Agreement renews automatically for successive periods of twelve (12) months unless either party gives at least {days} days' written notice before the end of the current term.",
        "Renews for 12 months unless notice is given",
      ],
      unacceptable: [
        "This Agreement renews automatically for successive periods of thirty-six (36) months unless the Customer gives at least {days} days' written notice before the end of the current term.",
        "Renews for 36 months unless notice is given",
      ],
    },
    position: {
      preferred: "Renewal by written agreement only.",
      acceptable: "Automatic renewal of no more than 12 months with mutual notice.",
      unacceptable: "Automatic renewal longer than 12 months, or notice owed by us only.",
    },
    fallback:
      "This Agreement may be renewed for a further period of twelve months only by written agreement signed by both parties.",
    keywords: ["renew", "renewal"],
    preferredPatterns: ["does not renew automatically"],
    unacceptablePatterns: ["(24|36|48|60)\\)? months unless"],
  },
  termination_rights: {
    title: "Termination",
    required: true,
    wording: {
      preferred: [
        "The Customer may terminate this Agreement for convenience on thirty (30) days' written notice without further charge.",
        "Termination for convenience on 30 days' notice",
      ],
      acceptable: [
        "Either party may terminate this Agreement for material breach that is not remedied within thirty (30) days of written notice.",
        "Termination for unremedied material breach",
      ],
      unacceptable: [
        "The Customer may not terminate this Agreement before the end of the term for any reason, and all fees for the term remain payable.",
        "No early termination",
      ],
    },
    position: {
      preferred: "Termination for convenience on no more than 30 days' notice.",
      acceptable: "Termination for unremedied material breach.",
      unacceptable: "No right to terminate early.",
    },
    fallback:
      "The Customer may terminate this Agreement on thirty days' written notice where the Supplier is in material breach or a regulator so requires.",
    keywords: ["terminate", "termination"],
    preferredPatterns: ["for convenience"],
    unacceptablePatterns: ["may not terminate"],
  },
  liability_cap: {
    title: "Limitation of liability",
    required: true,
    wording: {
      preferred: [
        "Each party's aggregate liability is limited to two (2) times the annual fees, and is unlimited for breach of data protection or confidentiality obligations.",
        "2x annual fees; uncapped for data and confidentiality",
      ],
      acceptable: [
        "Each party's aggregate liability is limited to the total fees paid or payable in the twelve (12) months preceding the claim.",
        "12 months' fees",
      ],
      unacceptable: [
        "The Supplier's aggregate liability is limited to the fees paid in the three (3) months preceding the claim, including for loss of Customer data.",
        "3 months' fees, including data loss",
      ],
    },
    position: {
      preferred: "At least 2x annual fees, uncapped for data protection and confidentiality.",
      acceptable: "12 months' fees.",
      unacceptable: "Less than 12 months' fees, or data loss capped at that level.",
    },
    fallback:
      "Each party's aggregate liability is limited to the fees paid or payable in the preceding twelve months, save that liability for breach of data protection obligations is limited to three times that amount.",
    keywords: ["liability", "limited to"],
    preferredPatterns: ["two \\(2\\) times", "unlimited for breach"],
    unacceptablePatterns: ["(one|three|six) \\(\\d\\) months preceding"],
  },
  indemnities: {
    title: "Indemnities",
    required: true,
    wording: {
      preferred: [
        "The Supplier shall indemnify the Customer against third-party claims arising from intellectual property infringement, data protection breach or the Supplier's negligence.",
        "IP, data protection and negligence",
      ],
      acceptable: [
        "The Supplier shall indemnify the Customer against third-party claims that the services infringe intellectual property rights.",
        "IP infringement only",
      ],
      unacceptable: [
        "The Customer shall indemnify the Supplier against all claims arising from use of the services, and the Supplier gives no indemnity.",
        "One-way indemnity from the Customer",
      ],
    },
    position: {
      preferred: "Supplier indemnity for IP, data protection and negligence.",
      acceptable: "Supplier indemnity for IP infringement.",
      unacceptable: "One-way indemnity in the supplier's favour.",
    },
    fallback:
      "The Supplier shall indemnify the Customer against third-party claims arising from infringement of intellectual property rights or breach of data protection law by the Supplier.",
    keywords: ["indemnify", "indemnity"],
    preferredPatterns: ["data protection breach"],
    unacceptablePatterns: ["customer shall indemnify"],
  },
  data_protection: {
    title: "Data protection",
    required: true,
    wording: {
      preferred: [
        "The Supplier processes Customer personal data only on documented instructions, stores it in the agreed region and obtains prior written consent before engaging a new subprocessor.",
        "Instructions only; consent for new subprocessors",
      ],
      acceptable: [
        "The Supplier processes Customer personal data under the attached Data Processing Addendum and gives thirty (30) days' notice of new subprocessors.",
        "DPA; 30 days' notice of subprocessors",
      ],
      unacceptable: [
        "The Supplier may use Customer data for any business purpose, including product development and transfer to third parties, without further notice.",
        "Unrestricted use of Customer data",
      ],
    },
    position: {
      preferred: "Processing on instructions, fixed region, prior consent for subprocessors.",
      acceptable: "DPA with notice of new subprocessors.",
      unacceptable: "Use of our data for the supplier's own purposes.",
    },
    fallback:
      "The Supplier shall process Customer personal data only on the Customer's documented instructions and shall give thirty days' notice of any new subprocessor, which the Customer may refuse.",
    keywords: ["personal data", "subprocessor", "data processing"],
    preferredPatterns: ["prior written consent"],
    unacceptablePatterns: ["any business purpose", "without further notice"],
  },
  breach_notification: {
    title: "Breach notification",
    required: true,
    wording: {
      preferred: [
        "The Supplier shall notify the Customer of any security incident affecting Customer data without undue delay and in any event within twenty-four (24) hours of becoming aware of it.",
        "Within 24 hours",
      ],
      acceptable: [
        "The Supplier shall notify the Customer of any security incident affecting Customer data within seventy-two (72) hours of becoming aware of it.",
        "Within 72 hours",
      ],
      unacceptable: [
        "The Supplier shall notify the Customer of a confirmed security incident at a time of the Supplier's choosing.",
        "No deadline",
      ],
    },
    position: {
      preferred: "Notice within 24 hours of awareness.",
      acceptable: "Notice within 72 hours of awareness.",
      unacceptable: "No notice clause, or no deadline.",
    },
    fallback:
      "The Supplier shall notify the Customer of any security incident affecting Customer data within twenty-four hours of becoming aware of it and shall keep the Customer informed until it is resolved.",
    keywords: ["security incident", "notify", "breach"],
    preferredPatterns: ["twenty-four \\(24\\) hours", "within 24 hours"],
    unacceptablePatterns: ["time of the supplier's choosing"],
  },
  audit_rights: {
    title: "Audit rights",
    required: true,
    wording: {
      preferred: [
        "The Customer and its regulators may audit the Supplier's controls and premises on reasonable notice, at least once in each contract year.",
        "Customer and regulator audit, yearly",
      ],
      acceptable: [
        "The Supplier shall provide its current independent assurance report on request, no more than once in each contract year.",
        "Assurance report on request",
      ],
      unacceptable: [
        "The Customer has no right to audit the Supplier or to request assurance reports.",
        "No audit right",
      ],
    },
    position: {
      preferred: "On-site audit for us and our regulators.",
      acceptable: "Current independent assurance report on request.",
      unacceptable: "No audit or assurance right.",
    },
    fallback:
      "The Supplier shall provide a current independent assurance report each year and permit audits required by the Customer's regulators.",
    keywords: ["audit", "assurance report"],
    preferredPatterns: ["regulators may audit"],
    unacceptablePatterns: ["no right to audit"],
  },
  sla: {
    title: "Service levels",
    required: false,
    wording: {
      preferred: [
        "The Supplier guarantees monthly availability of at least 99.95%, with service credits and a right to terminate for repeated failure.",
        "99.95% with credits and termination right",
      ],
      acceptable: [
        "The Supplier guarantees monthly availability of at least 99.9%, with service credits as the sole remedy.",
        "99.9% with service credits",
      ],
      unacceptable: [
        "The services are provided on a commercially reasonable efforts basis with no availability commitment and no service credits.",
        "No availability commitment",
      ],
    },
    position: {
      preferred: "99.95% with credits and termination for repeated failure.",
      acceptable: "99.9% with service credits.",
      unacceptable: "No committed service level.",
    },
    fallback:
      "The Supplier shall meet monthly availability of at least 99.9% and shall pay service credits for any shortfall.",
    keywords: ["availability", "service credits", "service level"],
    preferredPatterns: ["99\\.95%"],
    unacceptablePatterns: ["no availability commitment"],
  },
  payment_terms: {
    title: "Payment terms",
    required: true,
    wording: {
      preferred: [
        "Undisputed invoices are payable within forty-five (45) days of receipt.",
        "45 days from receipt",
      ],
      acceptable: [
        "Undisputed invoices are payable within thirty (30) days of receipt.",
        "30 days from receipt",
      ],
      unacceptable: [
        "All fees are payable annually in advance within seven (7) days of invoice and are non-refundable.",
        "Annually in advance, 7 days, non-refundable",
      ],
    },
    position: {
      preferred: "45 days from receipt of an undisputed invoice.",
      acceptable: "30 days from receipt.",
      unacceptable: "Non-refundable payment in advance.",
    },
    fallback:
      "Undisputed invoices are payable within thirty days of receipt, and prepaid fees are refunded pro rata on termination.",
    keywords: ["invoice", "payable", "fees"],
    preferredPatterns: ["forty-five \\(45\\) days"],
    unacceptablePatterns: ["annually in advance"],
  },
  governing_law: {
    title: "Governing law",
    required: true,
    wording: {
      preferred: [
        "This Agreement is governed by the laws of England and Wales and the parties submit to the exclusive jurisdiction of its courts.",
        "England and Wales",
      ],
      acceptable: ["This Agreement is governed by the laws of the State of New York.", "New York"],
      unacceptable: [
        "This Agreement is governed by the laws of a jurisdiction chosen by the Supplier from time to time.",
        "Supplier's choice",
      ],
    },
    position: {
      preferred: "England and Wales.",
      acceptable: "New York or an EU member state.",
      unacceptable: "A jurisdiction the supplier may change.",
    },
    fallback: "This Agreement is governed by the laws of England and Wales.",
    keywords: ["governed by", "jurisdiction"],
    preferredPatterns: ["england and wales"],
    unacceptablePatterns: ["chosen by the supplier"],
  },
};
