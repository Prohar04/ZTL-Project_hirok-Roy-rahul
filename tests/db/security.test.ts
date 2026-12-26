import { createHash, randomBytes } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, test } from "vitest";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const appKey = process.env.APP_SERVER_KEY!;

// Refuses to run anywhere but the local stack: it writes and abuses data.
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("tests/db only runs against a local Supabase");

/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = SupabaseClient<any>;
const options = { auth: { persistSession: false, autoRefreshToken: false } };

async function visitor() {
  const auth = createClient(url, key, options);
  const { data, error } = await auth.auth.signInAnonymously();
  if (error) throw error;
  const bearer = { Authorization: `Bearer ${data.session!.access_token}` };
  const client = (headers: Record<string, string>): Db => createClient<any>(url, key, { ...options, global: { headers: { ...bearer, ...headers } } });
  return {
    id: data.user!.id,
    /** What a visitor can do with their own token in the browser: no server key. */
    direct: client({}),
    /** An attacker setting the server's own flag without its key. */
    forged: client({ "x-system": "1", "x-app-key": "guess" }),
    /** A server request reading as the active role. */
    server: client({ "x-app-key": appKey }),
    /** A server business operation. */
    system: client({ "x-app-key": appKey, "x-system": "1" }),
  };
}
type Visitor = Awaited<ReturnType<typeof visitor>>;

async function one<T = any>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data as T;
}

async function world(v: Visitor) {
  const db = v.system;
  const ws = (await one(db.from("workspaces").insert({ owner_user_id: v.id, name: "Test" }).select("id").single())).id as string;
  await one(db.from("workspace_members").insert({ workspace_id: ws, user_id: v.id }));
  const staff: Record<string, string> = {};
  for (const role of ["owner", "requester", "approver"]) {
    staff[role] = (await one(db.from("staff").insert({ workspace_id: ws, name: role, email: `${role}@test.example`, role }).select("id").single())).id;
  }
  const actAs = (role: string) => one(db.from("workspace_members").update({ active_staff_id: staff[role] }).eq("workspace_id", ws).eq("user_id", v.id));
  await actAs("owner");
  const vendor = (await one(db.from("vendors").insert({ workspace_id: ws, name: "Acme Example", status: "pending_approval", tier: "high" }).select("id").single())).id as string;
  const finding = (await one(db.from("findings").insert({ workspace_id: ws, vendor_id: vendor, title: "Secret finding", severity: "high" }).select("id").single())).id as string;
  const contract = (await one(db.from("contracts").insert({ workspace_id: ws, vendor_id: vendor, title: "Secret contract", value: 100 }).select("id").single())).id as string;
  return { ws, staff, actAs, vendor, finding, contract };
}

let a: Visitor, b: Visitor;
let A: Awaited<ReturnType<typeof world>>, B: Awaited<ReturnType<typeof world>>;

beforeAll(async () => {
  [a, b] = [await visitor(), await visitor()];
  A = await world(a);
  B = await world(b);
});

describe("tenant isolation", () => {
  test("another session reads nothing, even with the server key", async () => {
    for (const db of [b.direct, b.server, b.system]) {
      for (const table of ["vendors", "findings", "contracts", "staff", "audit_events", "vendor_overview"]) {
        const rows = await one<any[]>(db.from(table).select("*").eq("workspace_id", A.ws));
        expect(rows, table).toEqual([]);
      }
      expect(await one<any[]>(db.from("workspaces").select("*").eq("id", A.ws))).toEqual([]);
    }
  });

  test("another session cannot write, move or reference foreign records", async () => {
    expect((await b.system.from("vendors").insert({ workspace_id: A.ws, name: "x" })).error).toBeTruthy();
    expect((await b.system.from("findings").insert({ workspace_id: B.ws, vendor_id: A.vendor, title: "x", severity: "low" })).error).toBeTruthy();
    expect(await one<any[]>(b.system.from("vendors").update({ name: "hijacked" }).eq("id", A.vendor).select())).toEqual([]);
    expect((await b.system.rpc("transition_vendor", { p_vendor: A.vendor, p_from: "pending_approval", p_to: "approved", p_reason: "x", p_staff: B.staff.owner })).error).toBeTruthy();
    expect((await b.system.from("workspace_members").insert({ workspace_id: A.ws, user_id: b.id })).error).toBeTruthy();
  });

  test("no session, no tables", async () => {
    const anon = createClient(url, key, options);
    expect((await anon.from("vendors").select("*")).error).toBeTruthy();
    expect((await anon.from("audit_events").select("*")).error).toBeTruthy();
  });
});

describe("writes need the server", () => {
  test("a visitor's own token cannot write around business rules", async () => {
    expect((await a.direct.from("vendors").insert({ workspace_id: A.ws, name: "Sneaked in" })).error).toBeTruthy();
    expect(await one<any[]>(a.direct.from("vendors").update({ status: "approved" }).eq("id", A.vendor).select())).toEqual([]);
    expect((await a.direct.from("audit_events").insert({ workspace_id: A.ws, action: "forged", record_type: "x" })).error).toBeTruthy();
    expect((await a.direct.rpc("hit_rate_limit", { p_key: "k", p_max: 1, p_window_seconds: 60 })).error).toBeTruthy();
    expect((await a.direct.rpc("run_scheduled_checks", { p_workspace: A.ws })).error).toBeTruthy();
    expect((await a.direct.rpc("purge_abandoned", { p_days: 30 })).error).toBeTruthy();
  });

  test("a requester sees vendor status but not findings or contract terms, and cannot fake the system flag", async () => {
    await A.actAs("requester");
    for (const db of [a.direct, a.server]) {
      expect(await one<any[]>(db.from("vendors").select("id").eq("id", A.vendor))).toHaveLength(1);
      expect(await one<any[]>(db.from("findings").select("*"))).toEqual([]);
      expect(await one<any[]>(db.from("contracts").select("*"))).toEqual([]);
      expect(await one<any[]>(db.from("audit_events").select("*"))).toEqual([]);
    }
    expect(await one<any[]>(a.forged.from("findings").select("*"))).toEqual([]);
    await A.actAs("owner");
    expect(await one<any[]>(a.server.from("findings").select("*"))).toHaveLength(1);
  });
});

describe("approvals", () => {
  test("nobody approves their own request, and the outcome applies in the same transaction", async () => {
    const open = () =>
      one<string>(a.system.rpc("open_approval", {
        p_request: { workspace_id: A.ws, subject_type: "vendor_onboarding", subject_id: A.vendor, vendor_id: A.vendor, title: "Onboard", requested_by: A.staff.requester, policy_snapshot: {} },
        p_steps: [{ group_no: 1, role: "approver", label: "Approve", status: "pending" }],
      }));
    const request = await open();
    expect(await open()).toBe(request); // a second submission is the same request
    const step = (await one(a.system.from("approval_steps").select("id").eq("request_id", request).single())).id;
    const decide = (staff: string) => a.system.rpc("decide_approval_step", { p_step: step, p_approve: true, p_staff: staff, p_comment: "ok", p_conditions: "" });
    expect((await decide(A.staff.requester)).error?.message).toContain("your own request");
    expect((await decide(A.staff.approver)).data).toBe("approved");
    expect((await one(a.system.from("vendors").select("status").eq("id", A.vendor).single())).status).toBe("approved");
    expect((await decide(A.staff.approver)).error).toBeTruthy(); // already decided
  });

  test("an exception cannot be accepted by the person who asked for it", async () => {
    const { error } = await a.system.from("risk_exceptions").insert({
      workspace_id: A.ws, vendor_id: A.vendor, finding_id: A.finding, rationale: "r", requested_by: A.staff.owner, accepted_by: A.staff.owner, expires_at: "2099-01-01", status: "accepted",
    });
    expect(error).toBeTruthy();
  });
});

describe("history cannot be rewritten", () => {
  test("audit events record before and after and cannot be edited or deleted", async () => {
    await one(a.system.from("vendors").update({ name: "Acme Renamed" }).eq("id", A.vendor));
    const [event] = await one<any[]>(a.system.from("audit_events").select("*").eq("record_id", A.vendor).eq("action", "update").order("id", { ascending: false }).limit(1));
    expect(event.before.name).toBe("Acme Example");
    expect(event.after.name).toBe("Acme Renamed");
    expect(await one<any[]>(a.system.from("audit_events").update({ reason: "edited" }).eq("id", event.id).select())).toEqual([]);
    expect(await one<any[]>(a.system.from("audit_events").delete().eq("id", event.id).select())).toEqual([]);
  });

  test("a published questionnaire version is immutable", async () => {
    const db = a.system;
    const template = (await one(db.from("questionnaire_templates").insert({ workspace_id: A.ws, name: "T" }).select("id").single())).id;
    const version = (await one(db.from("questionnaire_versions").insert({ workspace_id: A.ws, template_id: template, version: 1 }).select("id").single())).id;
    const question = (await one(db.from("questions").insert({ workspace_id: A.ws, version_id: version, key: "q1", text: "Original?" }).select("id").single())).id;
    await one(db.from("questionnaire_versions").update({ status: "published" }).eq("id", version));
    expect((await db.from("questions").update({ text: "Changed?" }).eq("id", question)).error).toBeTruthy();
    expect((await db.from("questions").insert({ workspace_id: A.ws, version_id: version, key: "q2", text: "New?" })).error).toBeTruthy();
    expect((await db.from("questionnaire_versions").update({ status: "draft" }).eq("id", version)).error).toBeTruthy();
  });
});

describe("files", () => {
  test("another session cannot read or add files in a workspace folder", async () => {
    const path = `${A.ws}/evidence/secret.txt`;
    const file = new Blob(["secret evidence"], { type: "text/plain" });
    expect((await a.direct.storage.from("documents").upload(path, file)).error).toBeNull();
    expect((await b.direct.storage.from("documents").download(path)).error).toBeTruthy();
    expect((await b.direct.storage.from("documents").createSignedUrl(path, 60)).error).toBeTruthy();
    expect((await b.direct.storage.from("documents").upload(`${A.ws}/evidence/planted.txt`, file)).error).toBeTruthy();
    const anon = createClient(url, key, options);
    expect((await anon.storage.from("documents").download(path)).error).toBeTruthy();
    expect((await anon.storage.from("documents").upload(`${A.ws}/vendor/x/y.txt`, file)).error).toBeTruthy();
  });
});

describe("vendor portal", () => {
  const anon = () => createClient<any>(url, key, { ...options, global: { headers: { "x-app-key": appKey } } });
  async function link(expires: string, revoked: string | null = null) {
    const token = randomBytes(32).toString("base64url");
    const row = await one(a.system.from("portal_links").insert({ workspace_id: A.ws, vendor_id: A.vendor, token_hash: createHash("sha256").update(token).digest("hex"), expires_at: expires, revoked_at: revoked }).select("id").single());
    return { token, id: row.id as string };
  }

  test("a valid token shows only vendor-safe data; expired, revoked and wrong tokens show nothing", async () => {
    const good = await link("2099-01-01");
    const { data, error } = await anon().rpc("portal_view", { p_token: good.token });
    expect(error).toBeNull();
    expect(data.vendor).toBe("Acme Renamed");
    expect(JSON.stringify(data)).not.toMatch(/Secret finding|Secret contract|tier|score/);
    for (const bad of [(await link("2000-01-01")).token, (await link("2099-01-01", new Date().toISOString())).token, "nonsense"]) {
      expect((await anon().rpc("portal_view", { p_token: bad })).error).toBeTruthy();
    }
  });

  test("a token cannot reach another vendor's questionnaire", async () => {
    const { token } = await link("2099-01-01");
    const other = (await one(b.system.from("questionnaire_templates").insert({ workspace_id: B.ws, name: "B" }).select("id").single())).id;
    const version = (await one(b.system.from("questionnaire_versions").insert({ workspace_id: B.ws, template_id: other, version: 1 }).select("id").single())).id;
    const assignment = (await one(b.system.from("questionnaire_assignments").insert({ workspace_id: B.ws, vendor_id: B.vendor, version_id: version, title: "B only" }).select("id").single())).id;
    expect((await anon().rpc("portal_save", { p_token: token, p_assignment: assignment, p_answers: {}, p_submit: true })).error).toBeTruthy();
    expect((await anon().rpc("portal_upload_path", { p_token: token, p_assignment: assignment, p_extension: "pdf" })).error).toBeTruthy();
  });
});

describe("date checks", () => {
  test("a renewal alert fires once, however often the checks run", async () => {
    const soon = new Date(Date.now() + 25 * 86_400_000).toISOString().slice(0, 10);
    await one(a.system.from("renewals").insert({ workspace_id: A.ws, contract_id: A.contract, vendor_id: A.vendor, end_date: soon, notice_deadline: soon, auto_renewal: true }));
    const first = await one(a.system.rpc("run_scheduled_checks", { p_workspace: A.ws }));
    const second = await one(a.system.rpc("run_scheduled_checks", { p_workspace: A.ws }));
    expect(first.renewal_alerts).toBe(1);
    expect(second.renewal_alerts).toBe(0);
    expect((await b.system.rpc("run_scheduled_checks", { p_workspace: A.ws })).error).toBeTruthy();
  });
});
