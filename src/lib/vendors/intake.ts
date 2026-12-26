import "server-only";

import { ApiError } from "@/lib/api/error";
import { must } from "@/lib/db";
import { addDays, today } from "@/lib/domain/dates";
import { findDuplicates, normalizeDomain } from "@/lib/domain/duplicates";
import { parseCsv } from "@/lib/domain/csv";
import { inherentRisk } from "@/lib/domain/scoring";
import type { Ctx } from "@/lib/tenancy/context";
import { createTask } from "@/lib/workflow/events";
import type { Tables, TablesInsert } from "@/types/database";

import { resumeOnboarding } from "./onboarding";
import { IMPORT_LIMIT, prepareImport } from "./rules";
import type { IntakeInput } from "./schema";

async function identities(ctx: Ctx) {
  return must(
    ctx
      .sys()
      .from("vendors")
      .select("id, name, website, domain, registration_number, tax_id")
      .eq("workspace_id", ctx.workspace.id),
  );
}

/** Creates the vendor record with its history and identifiers. Callers have already checked for duplicates. */
async function createVendor(
  ctx: Ctx,
  vendor: Omit<TablesInsert<"vendors">, "workspace_id" | "status">,
  reason: string,
) {
  const db = ctx.sys({ reason });
  const ws = ctx.workspace.id;
  const domain = normalizeDomain(vendor.website);
  const row = await must(
    db
      .from("vendors")
      .insert({
        ...vendor,
        domain,
        workspace_id: ws,
        status: "requested",
        stage_due_date: addDays(today(ctx.workspace.timezone), 14),
      })
      .select("*")
      .single(),
  );
  await must(
    db
      .from("vendor_status_history")
      .insert({
        workspace_id: ws,
        vendor_id: row.id,
        to_status: "requested",
        reason,
        changed_by: ctx.staff.id,
      }),
  );
  const known = [
    ["domain", domain],
    ["registration_number", vendor.registration_number],
    ["tax_id", vendor.tax_id],
  ] as const;
  const identifiers = known.flatMap(([type, value]) =>
    value ? [{ workspace_id: ws, vendor_id: row.id, type, value }] : [],
  );
  if (identifiers.length) await must(db.from("vendor_identifiers").insert(identifiers));
  return row;
}

/** Turns a request into a vendor and runs onboarding setup. The claim stops a double submit creating two. */
async function startOnboarding(ctx: Ctx, intake: Tables<"intake_requests">, reason: string) {
  const db = ctx.sys({ reason });
  const claimed = await must(
    db
      .from("intake_requests")
      .update({ status: "screening" })
      .eq("id", intake.id)
      .eq("workspace_id", ctx.workspace.id)
      .eq("status", intake.status)
      .is("vendor_id", null)
      .select("id"),
  );
  if (!claimed.length)
    throw new ApiError(
      409,
      "already_started",
      "This request is already being processed. Reload the page.",
    );

  let vendorId: string;
  try {
    const requester = await must(
      db
        .from("staff")
        .select("department_id")
        .eq("id", intake.requested_by)
        .eq("workspace_id", ctx.workspace.id)
        .single(),
    );
    const risk = inherentRisk({
      dataTypes: intake.data_types,
      systemAccess: intake.system_access,
      annualValue: intake.annual_value,
    });
    const vendor = await createVendor(
      ctx,
      {
        name: intake.vendor_name,
        website: intake.website,
        registration_number: intake.registration_number,
        tax_id: intake.tax_id,
        category: intake.category,
        description: intake.service_description,
        data_types: intake.data_types,
        system_access: intake.system_access,
        annual_value: intake.annual_value,
        currency: intake.currency,
        business_owner_id: intake.requested_by,
        department_id: requester.department_id,
        tier: risk.tier,
        inherent_score: risk.score,
      },
      reason,
    );
    vendorId = vendor.id;
    await must(
      db
        .from("intake_requests")
        .update({ vendor_id: vendor.id, tier: risk.tier, status: "in_progress" })
        .eq("id", intake.id),
    );
  } catch (error) {
    const { error: revert } = await db
      .from("intake_requests")
      .update({ status: intake.status })
      .eq("id", intake.id)
      .is("vendor_id", null);
    // Logged, not thrown: the original failure is the one the person needs to see.
    if (revert) console.error("Could not release the intake request:", revert.message);
    throw error;
  }
  return resumeOnboarding(ctx, vendorId);
}

export async function submitIntake(ctx: Ctx, input: IntakeInput) {
  const db = ctx.sys();
  const matches = findDuplicates(
    {
      name: input.vendor_name,
      website: input.website,
      registration_number: input.registration_number,
      tax_id: input.tax_id,
    },
    await identities(ctx),
  );
  const intake = await must(
    db
      .from("intake_requests")
      .insert({
        ...input,
        workspace_id: ctx.workspace.id,
        requested_by: ctx.staff.id,
        status: matches.length ? "duplicate_review" : "submitted",
        duplicate_matches: matches,
      })
      .select("*")
      .single(),
  );
  const href = `/app/intake/${intake.id}`;
  if (matches.length) {
    await createTask(ctx, {
      title: `Review possible duplicate: ${intake.vendor_name}`,
      assignee_role: "procurement",
      priority: "high",
      source: "system",
      link: href,
      dedupe_key: `intake-duplicate:${intake.id}`,
      dueInDays: 3,
    });
    return {
      id: intake.id,
      href,
      message: "Possible duplicate found. A person must decide before a vendor record is created.",
    };
  }
  const result = await startOnboarding(ctx, intake, "Intake request");
  return { id: intake.id, href, message: result.message };
}

/** The explicit human choice on a flagged request: proceed as a new vendor, or link it to one on file. */
export async function resolveIntake(
  ctx: Ctx,
  intakeId: string,
  choice: "continue" | "link",
  reason: string,
  vendorId?: string | null,
) {
  const db = ctx.sys({ reason });
  const intake = await must(
    db
      .from("intake_requests")
      .select("*")
      .eq("id", intakeId)
      .eq("workspace_id", ctx.workspace.id)
      .single(),
  );
  if (!["duplicate_review", "submitted"].includes(intake.status) || intake.vendor_id) {
    throw new ApiError(409, "already_decided", "This request has already been dealt with.");
  }
  const closeTask = () =>
    must(
      db
        .from("tasks")
        .update({ status: "done" })
        .eq("workspace_id", ctx.workspace.id)
        .eq("dedupe_key", `intake-duplicate:${intakeId}`),
    );

  if (choice === "link") {
    const matches = intake.duplicate_matches as { id: string; name: string }[];
    const match = matches.find((m) => m.id === vendorId);
    if (!match) throw new ApiError(400, "not_a_match", "Choose one of the listed vendors.");
    await must(
      db
        .from("intake_requests")
        .update({ status: "linked", vendor_id: match.id, decision_reason: reason })
        .eq("id", intakeId)
        .eq("status", intake.status)
        .select("id")
        .single(),
    );
    await closeTask();
    return {
      href: `/app/vendors/${match.id}`,
      message: `Linked to ${match.name}. No new record was created.`,
    };
  }
  await must(db.from("intake_requests").update({ decision_reason: reason }).eq("id", intakeId));
  const result = await startOnboarding(ctx, intake, `Intake request. ${reason}`);
  await closeTask();
  return { message: result.message };
}

/** Creates vendors from CSV at "requested". Duplicates and bad rows are reported, never merged. */
export async function importVendors(ctx: Ctx, csv: string) {
  const rows = parseCsv(csv.replace(/^\uFEFF/, ""));
  if (!rows.length) throw new ApiError(400, "empty", "The file has no data rows.");
  if (rows.length > IMPORT_LIMIT)
    throw new ApiError(400, "too_many_rows", `Import at most ${IMPORT_LIMIT} vendors at a time.`);
  const { accepted, rejected } = prepareImport(
    rows,
    await identities(ctx),
    ctx.workspace.base_currency,
  );
  let created = 0;
  for (const row of accepted) {
    // needs_rescore: refreshWorkspace computes the first scores in the background.
    await createVendor(
      ctx,
      { ...row, business_owner_id: ctx.staff.id, needs_rescore: true },
      "CSV import",
    );
    created++;
  }
  return { created, rejected };
}
