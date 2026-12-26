import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { must } from "@/lib/db";
import { normalizeDomain } from "@/lib/domain/duplicates";
import { inherentRisk } from "@/lib/domain/scoring";
import { requireContext } from "@/lib/tenancy/context";
import { profileSchema } from "@/lib/vendors/schema";

export const PATCH = apiHandler(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const ctx = await requireContext("vendor.edit");
    const id = z.guid().parse((await params).id);
    const { locations, ...input } = await parseJson(request, profileSchema);
    const risk = inherentRisk({
      dataTypes: input.data_types,
      systemAccess: input.system_access,
      annualValue: input.annual_value,
      singleSource: input.single_source,
    });
    await must(
      ctx
        .sys()
        .from("vendors")
        .update({
          ...input,
          domain: normalizeDomain(input.website),
          locations:
            locations
              ?.split(",")
              .map((part) => part.trim())
              .filter(Boolean) ?? [],
          tier: risk.tier,
          inherent_score: risk.score,
        })
        .eq("id", id)
        .eq("workspace_id", ctx.workspace.id)
        .select("id")
        .single(),
    );
    return { message: `Saved. Inherent tier: ${risk.tier}.` };
  },
);
