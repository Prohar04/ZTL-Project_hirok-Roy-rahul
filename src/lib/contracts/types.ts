import type { ContractFieldKey } from "@/lib/seed/contract-keys";

export type Found = { value: string; page: number; quote: string; confidence: number };
export type FoundObligation = { title: string; party: "vendor" | "us"; due_date: string | null; recurrence: string | null; page: number; quote: string };
export type Extraction = { fields: Partial<Record<ContractFieldKey, Found>>; obligations: FoundObligation[] };
export type Assessment = "preferred" | "acceptable" | "unacceptable" | "missing";
export type ClauseResult = {
  clause_type: string; title: string; assessment: Assessment; quote: string | null; page: number | null;
  explanation: string; fallback_wording: string;
};
