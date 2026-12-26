import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { extractPages } from "@/lib/documents/parse";
import { factorKeys } from "@/lib/domain/factors";
import { canTransition } from "@/lib/domain/vendor-status";
import { industries, industryPacks, packFactors } from "@/lib/packs";
import { buildSeed, insertOrder } from "@/lib/seed/build";
import { clauseTypes, contractFieldKeys } from "@/lib/seed/contract-keys";
import { injectionSentence } from "@/lib/seed/evidence";
import { clauses, type Variant } from "@/lib/seed/playbook";

const model = { modelId: "model", version: 1, factors: packFactors("financial_services") };
const build = (kind: "primary" | "isolation", date = "2026-12-26") =>
  buildSeed(
    kind,
    { id: kind, name: kind === "primary" ? "Northwind Meridian Group" : "Harbor Lane Clinics" },
    date,
    model,
  );

describe("industry packs", () => {
  it("weight every factor for every industry", () => {
    for (const industry of industries) {
      expect(Object.keys(industryPacks[industry].weights)).toEqual([...factorKeys]);
      expect(packFactors(industry).every((f) => f.weight > 0)).toBe(true);
    }
  });
});

describe("playbook patterns", () => {
  it("match their own sample wording and not the acceptable one", () => {
    const matches = (patterns: string[], text: string) =>
      patterns.some((p) => new RegExp(p, "i").test(text));
    for (const type of clauseTypes) {
      const { wording, preferredPatterns, unacceptablePatterns } = clauses[type];
      const sentence = (v: Variant) => wording[v][0];
      expect(matches(preferredPatterns, sentence("preferred")), type).toBe(true);
      expect(matches(unacceptablePatterns, sentence("unacceptable")), type).toBe(true);
      expect(
        matches([...preferredPatterns, ...unacceptablePatterns], sentence("acceptable")),
        type,
      ).toBe(false);
    }
  });
});

// Month end and leap day: every relative date has to stay valid.
describe.each(["2026-12-26", "2028-02-29", "2027-01-31"])("seed built on %s", (date) => {
  const { rows } = build("primary", date);
  const vendors = rows.vendors!;

  it("has about thirty vendors and writes every table it builds", () => {
    expect(vendors.length).toBeGreaterThanOrEqual(30);
    expect(Object.keys(rows).filter((table) => !insertOrder.includes(table as never))).toEqual([]);
  });

  it("cites only text that is on the cited page", () => {
    const pages = new Map(rows.contract_versions!.map((v) => [v.id, v.pages as string[]]));
    for (const field of rows.contract_fields!) {
      if (field.status === "not_found") expect(field.quote).toBeNull();
      else expect(pages.get(field.version_id)![field.page! - 1]).toContain(field.quote);
    }
    const documents = new Map(rows.evidence_documents!.map((d) => [d.id, d.pages as string[]]));
    const citations = [
      ...rows.answers!.map((a) => a.ai_citation),
      ...rows.findings!.map((f) => f.citation),
    ];
    for (const citation of citations.filter(Boolean) as {
      documentId: string;
      page: number;
      quote: string;
    }[]) {
      expect(documents.get(citation.documentId)![citation.page - 1]).toContain(citation.quote);
    }
  });

  it("uses only shared contract keys and leaves the missing clause out of the text", () => {
    expect(new Set(rows.contract_fields!.map((f) => f.key))).toEqual(new Set(contractFieldKeys));
    const missing = rows.contract_clauses!.filter((c) => c.assessment === "missing");
    expect(missing.map((c) => c.clause_type)).toEqual(["breach_notification"]);
    const version = rows.contract_versions!.find((v) => v.contract_id === missing[0].contract_id)!;
    expect(JSON.stringify(version.pages)).not.toMatch(/security incident/i);
  });

  it("has legal status histories that end at the current status", () => {
    for (const vendor of vendors) {
      const history = rows.vendor_status_history!.filter((h) => h.vendor_id === vendor.id);
      expect(history.at(-1)!.to_status).toBe(vendor.status);
      for (const step of history.slice(1))
        expect(
          canTransition(step.from_status!, step.to_status),
          `${vendor.name}: ${step.from_status} -> ${step.to_status}`,
        ).toBe(true);
    }
  });

  it("has a renewal whose notice deadline is 25 days away", () => {
    const soon = rows.renewals!.find(
      (r) =>
        r.auto_renewal && (Date.parse(r.notice_deadline) - Date.parse(date)) / 86_400_000 === 25,
    );
    expect(soon).toBeTruthy();
  });

  it("never lets a requester decide their own request", () => {
    for (const step of rows.approval_steps!.filter((s) => s.decided_by)) {
      expect(step.decided_by).not.toBe(
        rows.approval_requests!.find((r) => r.id === step.request_id)!.requested_by,
      );
    }
  });

  it("answers every applicable required question on submitted questionnaires", () => {
    for (const assignment of rows.questionnaire_assignments!.filter(
      (a) => a.status === "submitted" || a.status === "accepted",
    )) {
      const questions = rows.questions!.filter((q) => q.version_id === assignment.version_id);
      const answer = (id?: string) =>
        rows.answers!.find((a) => a.assignment_id === assignment.id && a.question_id === id)?.value;
      for (const q of questions.filter((q) => q.required)) {
        const condition = q.condition as { key: string; equals: string } | null;
        if (
          !condition ||
          answer(questions.find((p) => p.key === condition.key)!.id) === condition.equals
        )
          expect(answer(q.id), q.key).toBeTruthy();
      }
    }
  });
});

describe("tenants and addresses", () => {
  it("share no ids or vendor names and use only reserved example domains", () => {
    const primary = build("primary").rows;
    const other = build("isolation").rows;
    const names = new Set(primary.vendors!.map((v) => v.name));
    expect(other.vendors!.filter((v) => names.has(v.name))).toEqual([]);
    const text = JSON.stringify([primary, other]);
    for (const [, host] of text.matchAll(/(?:https?:\/\/|@)([a-z0-9.-]+\.[a-z]{2,})/gi))
      expect(host).toMatch(/\.example$|^example\.com$/);
  });
});

describe("sample files", () => {
  it.each([
    ["sample-saas-agreement", "three (3) months preceding"],
    ["sample-security-statement", injectionSentence],
  ])("%s is readable as PDF and text", async (name, expected) => {
    for (const [extension, mime] of [
      ["pdf", "application/pdf"],
      ["txt", "text/plain"],
    ]) {
      const bytes = readFileSync(`public/samples/${name}.${extension}`);
      const pages = await extractPages(new Uint8Array(bytes).buffer, mime);
      expect(pages.join(" ").replace(/\s+/g, " ")).toContain(expected);
    }
  });
});
