/** Inbound monitoring events: signature, normalisation, vendor matching and risk impact. Pure and tested. */
import { createHmac, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { findDuplicates, type Identity } from "@/lib/domain/duplicates";

import { eventTypes, type EventType } from "./scenarios";

const lower = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (typeof v === "string" ? v.trim().toLowerCase() : v), schema);

export const eventSchema = z.object({
  provider: z.string().trim().min(1).max(60).nullish(),
  eventId: z.string().trim().min(1).max(200),
  type: lower(z.enum(eventTypes)),
  severity: lower(z.enum(["low", "medium", "high", "critical"])),
  title: z.string().trim().min(1).max(200),
  detail: z.string().trim().max(4000).nullish(),
  vendorName: z.string().trim().min(1).max(200),
  vendorDomain: z.string().trim().max(200).nullish(),
  matchedName: z.string().trim().max(200).nullish(),
});

export type MonitoringEvent = ReturnType<typeof normalise>;

/** Turns any provider payload into the one shape the pipeline handles. Throws when fields are missing. */
export function normalise(payload: unknown, provider = "webhook") {
  const data = eventSchema.parse(payload);
  return {
    ...data,
    provider: data.provider ?? provider,
    detail: data.detail ?? null,
    vendorDomain: data.vendorDomain ?? null,
    matchedName: data.matchedName ?? null,
  };
}

export const sign = (body: string, secret: string) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

export function verifySignature(body: string, signature: string | null, secret: string): boolean {
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(signature ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const tokens = (name: string) => new Set(name.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2));

export type Match = { vendorId: string | null; confidence: number; status: "confirmed" | "possible" | "unmatched"; reason: string };

/** An exact domain or name on one vendor is confirmed; anything looser waits for a person. */
export function matchVendor(event: { vendorName: string; vendorDomain: string | null }, vendors: (Identity & { id: string })[]): Match {
  const exact = findDuplicates({ name: event.vendorName, website: event.vendorDomain }, vendors);
  if (exact.length === 1) {
    const byDomain = exact[0].reasons.includes("Same web domain");
    return { vendorId: exact[0].id, confidence: byDomain ? 0.98 : 0.92, status: "confirmed", reason: exact[0].reasons.join(", ") };
  }
  if (exact.length > 1) return { vendorId: exact[0].id, confidence: 0.6, status: "possible", reason: `${exact.length} vendors share this name or domain` };

  const wanted = tokens(event.vendorName);
  const [best] = vendors
    .map((vendor) => {
      const own = tokens(vendor.name);
      const shared = [...wanted].filter((t) => own.has(t)).length;
      return { vendor, score: shared / Math.max(1, new Set([...wanted, ...own]).size) };
    })
    .sort((a, b) => b.score - a.score);
  if (best && best.score >= 0.4) {
    return { vendorId: best.vendor.id, confidence: Math.round(best.score * 80) / 100, status: "possible", reason: `Name resembles ${best.vendor.name}` };
  }
  return { vendorId: null, confidence: 0, status: "unmatched", reason: "No vendor has this name or domain" };
}

const impact: Record<EventType, string[]> = {
  breach: ["incident_history", "security_controls"],
  rating_change: ["security_controls"],
  certificate_expiry: ["compliance_posture"],
  sanctions_hit: [], // only a person's confirmation may move the score
  adverse_media: ["sanctions_reputation"],
  financial_downgrade: ["financial_health"],
  ownership_change: ["operational_resilience"],
  sla_breach: ["operational_resilience"],
};
const value = { low: 40, medium: 60, high: 80, critical: 95 };

export const factorImpact = (type: EventType, severity: keyof typeof value) => impact[type].map((factor) => ({ factor, value: value[severity] }));

export const findingDomain: Record<EventType, string> = {
  breach: "security", rating_change: "security", certificate_expiry: "compliance", sanctions_hit: "sanctions",
  adverse_media: "sanctions", financial_downgrade: "financial", ownership_change: "resilience", sla_breach: "resilience",
};
