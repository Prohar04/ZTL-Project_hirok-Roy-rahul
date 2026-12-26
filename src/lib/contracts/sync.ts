import "server-only";

import { must } from "@/lib/db";
import { noticeDeadline } from "@/lib/domain/dates";
import { convert } from "@/lib/domain/money";
import type { Ctx } from "@/lib/tenancy/context";

import { canonicalValue } from "./cite";
import { effectiveFields } from "./effective";

/** Writes the values in force onto the contract and recomputes its renewal dates. Safe to repeat. */
export async function syncContract(ctx: Ctx, contractId: string) {
  const db = ctx.sys({ actor: "system" });
  const ws = ctx.workspace.id;
  const contract = await must(
    db.from("contracts").select("*, versions:contract_versions(id, version, kind, effective_date), fields:contract_fields(version_id, key, value, status)")
      .eq("id", contractId).eq("workspace_id", ws).single(),
  );
  const effective = effectiveFields(contract.versions, contract.fields);
  const read = (key: string) => {
    const value = effective.get(key)?.field.value;
    return value ? canonicalValue(key, value) : null;
  };

  const endDate = read("end_date") ?? contract.end_date;
  const notice = read("notice_period_days") !== null ? Number(read("notice_period_days")) : contract.notice_period_days;
  const auto = read("auto_renewal") !== null ? read("auto_renewal") === "yes" : contract.auto_renewal;
  const value = read("value") !== null ? Number(read("value")) : contract.value;
  const currency = read("currency") ?? contract.currency;

  let rate: { rate_to_base: number; rate_date: string } | null = null;
  if (currency !== ctx.workspace.base_currency) {
    const rates = await must(db.from("exchange_rates").select("rate_to_base, rate_date").eq("workspace_id", ws).eq("currency", currency).order("rate_date", { ascending: false }).limit(1));
    rate = rates[0] ?? null;
  }
  const fx = currency === ctx.workspace.base_currency ? 1 : rate ? Number(rate.rate_to_base) : null;

  await must(db.from("contracts").update({
    effective_date: read("effective_date") ?? contract.effective_date,
    end_date: endDate,
    notice_period_days: notice,
    auto_renewal: auto,
    value,
    currency,
    fx_rate: fx ?? 1,
    ...(rate ? { fx_date: rate.rate_date } : {}),
    // Without a stored rate the converted value stays empty rather than pretending 1:1.
    base_value: value !== null && fx !== null ? convert(Number(value), fx) : null,
  }).eq("id", contractId).eq("workspace_id", ws));

  if (!endDate || contract.status === "terminated") return;
  const renewal = (await must(db.from("renewals").select("*").eq("contract_id", contractId).eq("workspace_id", ws).limit(1)))[0];
  const deadline = noticeDeadline(endDate, notice ?? 0);
  const statuses = ["end_date", "notice_period_days", "auto_renewal"].map((key) => effective.get(key)?.field.status);
  const verified =
    statuses.every((s) => s === "confirmed" || s === "corrected") ||
    // Dates verified earlier stay verified while they are unchanged and nothing new is waiting for review.
    Boolean(renewal?.dates_verified && renewal.end_date === endDate && renewal.notice_deadline === deadline && !statuses.includes("unverified"));
  const dates = { end_date: endDate, notice_deadline: deadline, auto_renewal: auto ?? false, dates_verified: verified };

  if (!renewal) {
    await must(db.from("renewals").insert({ workspace_id: ws, contract_id: contractId, vendor_id: contract.vendor_id, owner_id: contract.owner_id, ...dates }));
    return;
  }
  // A later end date on a decided renewal is a new cycle that needs its own decision.
  const reopen = renewal.stage === "decided" && endDate > renewal.end_date
    ? { stage: "upcoming", decision: null, decision_reason: null, decided_by: null, decided_at: null, review_pack: null }
    : {};
  await must(db.from("renewals").update({ ...dates, ...reopen }).eq("id", renewal.id));
  await must(db.from("tasks").update({ due_date: deadline }).eq("workspace_id", ws).eq("dedupe_key", `renewal:${renewal.id}`).eq("status", "open"));
}
