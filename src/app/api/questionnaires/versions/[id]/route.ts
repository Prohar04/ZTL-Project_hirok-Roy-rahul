import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { addQuestion, publishVersion, questionInput } from "@/lib/questionnaires/templates";
import { requireContext } from "@/lib/tenancy/context";

type Params = { params: Promise<{ id: string }> };

/** POST adds a question to a draft; PATCH publishes it. */
export const POST = apiHandler(async (request: Request, { params }: Params) => {
  const ctx = await requireContext("questionnaire.manage");
  const id = z.uuid().parse((await params).id);
  await addQuestion(ctx, id, await parseJson(request, questionInput));
  return { message: "Question added." };
});

export const PATCH = apiHandler(async (_request: Request, { params }: Params) => {
  const ctx = await requireContext("questionnaire.manage");
  await publishVersion(ctx, z.uuid().parse((await params).id));
  return { message: "Version published. It can no longer be edited." };
});
