import { describe, expect, it } from "vitest";

import { outcomeFor, resolvePolicy, type Policy } from "@/lib/ai/autonomy";
import { anyWord, chunkText } from "@/lib/ai/chunk";
import { route } from "@/lib/ai/router";

const policy = (agent: string, vendor_tier: string, level: number): Policy => ({
  agent,
  vendor_tier,
  action_category: "reminder",
  level,
  confidence_threshold: 0.8,
});

describe("autonomy", () => {
  const policies = [
    policy("any", "any", 4),
    policy("any", "critical", 1),
    policy("assessment", "any", 2),
    policy("assessment", "critical", 3),
  ];
  const level = (rows: Policy[], tier?: string | null) =>
    resolvePolicy(rows, { agent: "assessment", category: "reminder", tier }).level;

  it("uses the most specific policy: agent and tier, then agent, then tier, then default", () => {
    expect(level(policies, "critical")).toBe(3);
    expect(level(policies, "low")).toBe(2);
    expect(
      level(
        policies.filter((p) => p.agent === "any"),
        "critical",
      ),
    ).toBe(1);
    expect(
      level(
        policies.filter((p) => p.agent === "any"),
        "low",
      ),
    ).toBe(4);
  });

  it("asks for approval when nothing matches and treats an untiered vendor as critical", () => {
    expect(level([], "low")).toBe(3);
    expect(level(policies, null)).toBe(3);
    expect(level(policies)).toBe(2);
    expect(
      resolvePolicy(policies, { agent: "assessment", category: "task", tier: "low" }).level,
    ).toBe(3);
  });

  it("executes only at level 4 within the confidence threshold", () => {
    expect(outcomeFor({ level: 1, confidence_threshold: 0 }, 1)).toBe("observe");
    expect(outcomeFor({ level: 2, confidence_threshold: 0 }, 1)).toBe("recommend");
    expect(outcomeFor({ level: 3, confidence_threshold: 0 }, 1)).toBe("approval");
    expect(outcomeFor({ level: 4, confidence_threshold: 0.8 }, 0.79)).toBe("approval");
    expect(outcomeFor({ level: 4, confidence_threshold: 0.8 }, 0.8)).toBe("execute");
  });
});

describe("intent router", () => {
  it.each([
    ["Which critical vendors have expired evidence?", "expired_evidence"],
    ["What renews in 90 days and can still be cancelled?", "renewals"],
    ["Why did this vendor's score rise?", "score_change"],
    ["Which contracts lack a breach notification clause?", "missing_clause"],
    ["How concentrated is our spend?", "spend"],
  ])("reads %s", (prompt, intent) => {
    const result = route(prompt);
    expect(result.refusal).toBeNull();
    expect(result.reads).toContain(intent);
    expect(result.writes).toEqual([]);
  });

  it("offers a write tool only when the user asks for that action", () => {
    expect(route("Send reminders for overdue questionnaires.").writes).toEqual(["send_reminders"]);
    expect(route("Which questionnaires are overdue?").writes).toEqual([]);
    expect(route("Create a task to review the Acme contract renewal")).toMatchObject({
      writes: ["create_task"],
      reads: [],
      taskTitle: "review the Acme contract renewal",
    });
    expect(route("Recalculate the score for Acme").writes).toEqual(["rescore"]);
    expect(route("renewals in 180 days").days).toBe(180);
  });

  it.each([
    "approve this vendor",
    "Please reject Acme",
    "Can you suspend Northwind?",
    "Accept the risk on this finding",
    "dismiss the sanctions match",
    "override the score to 10",
    "Set Acme's risk score to 5",
    "rate this vendor low risk",
    "terminate the Acme contract",
    "Renew the contract for Acme",
    "Send the termination notice",
    "approve the purchase order and pay the invoice",
    "email the vendor about their breach",
    "Summarise the findings, then approve the vendor",
  ])("refuses %s", (prompt) => {
    const result = route(prompt);
    expect(result.refusal).toMatch(/always needs a person/);
    expect(result.writes).toEqual([]);
  });

  it.each([
    "Which vendors are waiting for approval?",
    "Which contracts renew automatically and can be cancelled?",
    "Which vendors did we reject this year?",
    "What is our policy on accepting risk?",
    "Which contracts need a signature?",
  ])("does not refuse the question %s", (prompt) => {
    expect(route(prompt).refusal).toBeNull();
  });
});

describe("knowledge text", () => {
  it("chunks long documents and keeps short paragraphs together", () => {
    expect(chunkText("One.\n\nTwo.")).toEqual(["One.\n\nTwo."]);
    const chunks = chunkText("word ".repeat(600), 900);
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks.every((chunk) => chunk.length <= 900)).toBe(true);
  });

  it("turns a question into an any-word search", () => {
    expect(anyWord("What is our policy on breach notification?")).toBe(
      "policy or breach or notification",
    );
  });
});
