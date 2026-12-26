import { apiHandler } from "@/lib/api/server";
import { requireContext } from "@/lib/tenancy/context";

/** Global search across what the acting role may read. */
export const GET = apiHandler(async (request: Request) => {
  const ctx = await requireContext();
  const term = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 80).replace(/[%_,()*]/g, " ");
  if (term.length < 2) return [];
  const like = `%${term}%`;
  const ws = ctx.workspace.id;
  const [vendors, contracts, evidence, findings, tasks] = await Promise.all([
    ctx.db.from("vendors").select("id, name, category").eq("workspace_id", ws).ilike("name", like).limit(6),
    ctx.db.from("contracts").select("id, title").eq("workspace_id", ws).ilike("title", like).limit(5),
    ctx.db.from("evidence_documents").select("id, title").eq("workspace_id", ws).ilike("title", like).limit(5),
    ctx.db.from("findings").select("id, title, vendor_id").eq("workspace_id", ws).ilike("title", like).limit(5),
    ctx.db.from("tasks").select("id, title, link").eq("workspace_id", ws).ilike("title", like).limit(5),
  ]);
  return [
    ...(vendors.data ?? []).map((v) => ({ group: "Vendors", id: v.id, label: v.name, href: `/app/vendors/${v.id}` })),
    ...(contracts.data ?? []).map((c) => ({ group: "Contracts", id: c.id, label: c.title, href: `/app/contracts/${c.id}` })),
    ...(evidence.data ?? []).map((e) => ({ group: "Evidence", id: e.id, label: e.title, href: `/app/evidence/${e.id}` })),
    ...(findings.data ?? []).map((f) => ({ group: "Findings", id: f.id, label: f.title, href: `/app/vendors/${f.vendor_id}?tab=findings` })),
    ...(tasks.data ?? []).map((t) => ({ group: "Tasks", id: t.id, label: t.title, href: t.link ?? "/app/tasks" })),
  ];
});
