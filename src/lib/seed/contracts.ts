/** Sample contracts: the page text is built from the same values as the columns, so citations are exact. */
import { noticeDeadline } from "@/lib/domain/dates";
import { convert } from "@/lib/domain/money";

import type { Seed } from "./builder";
import {
  clauseTypes,
  contractFieldKeys,
  contractFieldLabels,
  type ClauseType,
  type ContractFieldKey,
} from "./contract-keys";
import { clauses, type Variant } from "./playbook";

export type ContractSpec = {
  vendor: string;
  title: string;
  type: "msa" | "sow" | "saas" | "dpa" | "other";
  status?: "active" | "expired" | "terminated";
  value: number;
  currency?: "USD" | "EUR" | "GBP";
  /** Days from today. */
  effective: number;
  end: number;
  noticeDays: number;
  autoRenewal?: boolean;
  /** Clauses not listed are acceptable wording. */
  terms?: Partial<Record<ClauseType, Variant | "missing">>;
  /** Fields a person has checked against the page. */
  confirmed?: ContractFieldKey[];
  datesVerified?: boolean;
  amendment?: boolean;
};

export const rates = { USD: 1, EUR: 1.08, GBP: 1.27 } as const;

const typeNames = {
  msa: "master services agreement",
  sow: "statement of work",
  saas: "software subscription agreement",
  dpa: "data processing addendum",
  other: "services agreement",
};

export function renderContract(
  buyer: string,
  supplier: string,
  spec: ContractSpec,
  effective: string,
  end: string,
) {
  const currency = spec.currency ?? "USD";
  const variantOf = (type: ClauseType): Variant | "missing" =>
    spec.terms?.[type] ??
    (type === "auto_renewal" && !spec.autoRenewal ? "preferred" : "acceptable");
  const found: Partial<Record<ContractFieldKey, { value: string; quote: string; page: number }>> =
    {};
  const pages: string[][] = [[], [], []];
  const say = (
    page: number,
    heading: string,
    sentence: string,
    fields: Partial<Record<ContractFieldKey, string>> = {},
  ) => {
    pages[page - 1].push(`${heading}\n${sentence}`);
    for (const [key, value] of Object.entries(fields))
      found[key as ContractFieldKey] = { value, quote: sentence, page };
  };
  const clause = (
    page: number,
    type: ClauseType,
    key?: ContractFieldKey,
    extra: Partial<Record<ContractFieldKey, string>> = {},
  ) => {
    const variant = variantOf(type);
    if (variant === "missing") return;
    const [sentence, short] = clauses[type].wording[variant];
    say(page, clauses[type].title, sentence.replace("{days}", String(spec.noticeDays)), {
      ...(key ? { [key]: short } : {}),
      ...extra,
    });
  };

  say(
    1,
    spec.title.toUpperCase(),
    `This Agreement is made between ${buyer} (the "Customer") and ${supplier} (the "Supplier").`,
    { parties: `${buyer}; ${supplier}` },
  );
  say(1, "Nature of agreement", `This document is a ${typeNames[spec.type]}.`, {
    contract_type: spec.type,
  });
  say(
    1,
    "Charges",
    `The annual contract value is ${currency} ${spec.value.toLocaleString("en-US")}.`,
    { value: String(spec.value), currency },
  );
  say(1, "Commencement", `This Agreement takes effect on ${effective}.`, {
    effective_date: effective,
  });
  say(1, "Term", `The current term ends on ${end}.`, { end_date: end });
  clause(1, "auto_renewal", undefined, {
    auto_renewal: spec.autoRenewal ? "yes" : "no",
    notice_period_days: String(spec.noticeDays),
  });
  clause(1, "termination_rights", "termination_rights");
  clause(1, "payment_terms", "payment_terms");
  clause(2, "liability_cap", "liability_cap");
  clause(2, "indemnities", "indemnities");
  clause(2, "data_protection", "data_protection");
  clause(2, "breach_notification", "breach_notification");
  clause(2, "audit_rights", "audit_rights");
  clause(3, "sla", "sla");
  clause(3, "governing_law", "governing_law");
  say(
    3,
    "Supplier obligations",
    "The Supplier shall deliver an independent assurance report each year and attend a service review each quarter.",
    { obligations: "Annual assurance report; quarterly service review" },
  );

  return { pages: pages.map((p) => p.join("\n\n")), found, variantOf };
}

/** Adds one contract with its document, extracted fields, clause review, obligations and renewal. */
export function addContract(
  seed: Seed,
  spec: ContractSpec,
  ids: { buyer: string; vendorId: string; vendorName: string; ownerId: string; legalId: string },
) {
  const currency = spec.currency ?? "USD";
  const effective = seed.day(spec.effective);
  const end = seed.day(spec.end);
  const status = spec.status ?? "active";
  const { pages, found, variantOf } = renderContract(
    ids.buyer,
    ids.vendorName,
    spec,
    effective,
    end,
  );

  const contract = seed.add("contracts", {
    vendor_id: ids.vendorId,
    title: spec.title,
    type: spec.type,
    status,
    value: spec.value,
    currency,
    fx_rate: rates[currency],
    fx_date: seed.today,
    base_value: convert(spec.value, rates[currency]),
    effective_date: effective,
    end_date: end,
    auto_renewal: spec.autoRenewal ?? false,
    notice_period_days: spec.noticeDays,
    owner_id: ids.ownerId,
    created_at: seed.ago(Math.max(1, -spec.effective)),
  });
  const version = seed.add("contract_versions", {
    contract_id: contract.id,
    version: 1,
    kind: "original",
    effective_date: effective,
    file_name: `${spec.title.replaceAll(" ", "-").toLowerCase()}.pdf`,
    pages,
    processing_status: "ready",
  });

  for (const key of contractFieldKeys) {
    const hit = found[key];
    const confirmed = spec.confirmed?.includes(key);
    seed.add("contract_fields", {
      contract_id: contract.id,
      version_id: version.id,
      key,
      label: contractFieldLabels[key],
      value: hit?.value ?? null,
      page: hit?.page ?? null,
      quote: hit?.quote ?? null,
      confidence: hit ? (confirmed ? 0.98 : 0.86) : null,
      status: !hit ? "not_found" : confirmed ? "confirmed" : "unverified",
      extracted_by: "rules",
      verified_by: confirmed ? ids.legalId : null,
      verified_at: confirmed ? seed.ago(20) : null,
    });
  }

  for (const type of clauseTypes) {
    const variant = variantOf(type);
    const rule = clauses[type];
    const hit =
      variant === "missing"
        ? null
        : rule.wording[variant][0].replace("{days}", String(spec.noticeDays));
    const page = hit ? pages.findIndex((p) => p.includes(hit)) + 1 : null;
    seed.add("contract_clauses", {
      contract_id: contract.id,
      clause_type: type,
      title: rule.title,
      quote: hit,
      page,
      assessment: variant,
      explanation:
        variant === "missing"
          ? `No ${rule.title.toLowerCase()} clause was found. Playbook position: ${rule.position.acceptable}`
          : `Playbook ${variant} position: ${rule.position[variant]}`,
      fallback_wording: variant === "missing" || variant === "unacceptable" ? rule.fallback : null,
      status: "open",
    });
  }

  if (spec.amendment) {
    const sentence =
      "Amendment 1 replaces the payment clause: undisputed invoices are payable within forty-five (45) days of receipt. All other terms are unchanged.";
    const amendment = seed.add("contract_versions", {
      contract_id: contract.id,
      version: 2,
      kind: "amendment",
      effective_date: seed.day(-60),
      file_name: "amendment-1.pdf",
      pages: [`AMENDMENT 1 to ${spec.title}\n\n${sentence}`],
      processing_status: "ready",
    });
    seed.add("contract_fields", {
      contract_id: contract.id,
      version_id: amendment.id,
      key: "payment_terms",
      label: contractFieldLabels.payment_terms,
      value: "45 days from receipt",
      page: 1,
      quote: sentence,
      confidence: 0.9,
      status: "unverified",
      extracted_by: "rules",
    });
  }

  if (status !== "active") return { contract, version, renewal: null };

  const deadline = noticeDeadline(end, spec.noticeDays);
  const duties = [
    {
      title: "Deliver the annual assurance report",
      party: "vendor" as const,
      due: seed.day(45),
      recurrence: "yearly",
      key: "obligations" as const,
    },
    {
      title: "Hold the quarterly service review",
      party: "us" as const,
      due: seed.day(spec.amendment ? -6 : 20),
      recurrence: "quarterly",
      key: "obligations" as const,
    },
    {
      title: `Give renewal notice for ${spec.title} by ${deadline}`,
      party: "us" as const,
      due: deadline,
      recurrence: null,
      key: "notice_period_days" as const,
    },
    {
      title: "Notify security incidents within the contractual period",
      party: "vendor" as const,
      due: null,
      recurrence: "on each incident",
      key: "breach_notification" as const,
    },
  ];
  for (const duty of duties) {
    const hit = found[duty.key];
    if (!hit) continue;
    seed.add("obligations", {
      contract_id: contract.id,
      vendor_id: ids.vendorId,
      title: duty.title,
      party: duty.party,
      due_date: duty.due,
      recurrence: duty.recurrence,
      owner_id: ids.ownerId,
      page: hit.page,
      quote: hit.quote,
      status: "open",
    });
  }

  const renewal = seed.add("renewals", {
    contract_id: contract.id,
    vendor_id: ids.vendorId,
    end_date: end,
    notice_deadline: deadline,
    auto_renewal: spec.autoRenewal ?? false,
    dates_verified: spec.datesVerified ?? false,
    owner_id: ids.ownerId,
    stage: "upcoming",
  });
  return { contract, version, renewal };
}

export function addPlaybook(seed: Seed) {
  for (const type of clauseTypes) {
    const rule = clauses[type];
    seed.add("clause_playbooks", {
      clause_type: type,
      title: rule.title,
      required: rule.required,
      preferred: rule.position.preferred,
      acceptable: rule.position.acceptable,
      unacceptable: rule.position.unacceptable,
      fallback_wording: rule.fallback,
      keywords: rule.keywords,
      preferred_patterns: rule.preferredPatterns,
      unacceptable_patterns: rule.unacceptablePatterns,
    });
  }
}
