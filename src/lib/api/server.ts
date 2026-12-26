import "server-only";

import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

import type { ApiResponse } from "@/types/api";

import { ApiError } from "./error";

/** Validates a JSON request body, answering 400 when it does not match `schema`. */
export async function parseJson<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.output<S>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ApiError(400, "invalid_json", "The request body is not valid JSON.");
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new ApiError(400, "invalid_input", z.prettifyError(result.error));
  }
  return result.data;
}

/** Wraps a Route Handler: returned values become `{ data }`, thrown errors become `{ error }`. */
export function apiHandler<Args extends unknown[]>(handler: (...args: Args) => Promise<unknown>) {
  return async (...args: Args): Promise<Response> => {
    try {
      const result = await handler(...args);
      return result instanceof Response ? result : Response.json({ data: result ?? null });
    } catch (error) {
      unstable_rethrow(error); // redirect() and notFound() work by throwing
      const known = error instanceof ApiError;
      if (!known) console.error(error);
      const body: ApiResponse<never> = {
        error: known
          ? { code: error.code, message: error.message }
          : { code: "internal_error", message: "Something went wrong. Please try again." },
      };
      return Response.json(body, { status: known ? error.status : 500 });
    }
  };
}
