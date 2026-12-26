import type { ApiResponse } from "@/types/api";

import { ApiError } from "./error";

/** Calls a route wrapped in `apiHandler` and returns its `data`, throwing `ApiError` on failure. */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init).catch((error: unknown) => {
    if (init?.signal?.aborted) throw error; // cancelled by the caller, not a failure
    throw new ApiError(0, "network_error", "Could not reach the server. Check your connection.");
  });
  const body: ApiResponse<T> | null = await response.json().catch(() => null);

  if (body && "error" in body) {
    throw new ApiError(response.status, body.error.code, body.error.message);
  }
  if (!response.ok || !body) {
    throw new ApiError(response.status, "bad_response", "The server sent an unexpected response.");
  }
  return body.data;
}
