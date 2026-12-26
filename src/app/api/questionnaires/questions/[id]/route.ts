import { z } from "zod";

import { apiHandler, parseJson } from "@/lib/api/server";
import { deleteQuestion, questionInput, updateQuestion } from "@/lib/questionnaires/templates";
import { requireContext } from "@/lib/tenancy/context";

type Params = { params: Promise<{ id: string }> };

export const PATCH = apiHandler(async (request: Request, { params }: Params) => {
  const ctx = await requireContext("questionnaire.manage");
  const id = z.uuid().parse((await params).id);
  await updateQuestion(ctx, id, await parseJson(request, questionInput));
  return { message: "Question saved." };
});

export const DELETE = apiHandler(async (_request: Request, { params }: Params) => {
  const ctx = await requireContext("questionnaire.manage");
  await deleteQuestion(ctx, z.uuid().parse((await params).id));
  return { message: "Question removed." };
});
