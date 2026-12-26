import { ApiError } from "@/lib/api/error";

type DbError = { code?: string; message: string };

// Postgres codes whose messages our own SQL raises for users.
const userFacing: Record<string, number> = { "23514": 400, "40001": 409, P0002: 404, "54000": 429 };

/** Unwraps a Supabase result, turning database errors into safe API errors. */
export async function must<T>(query: PromiseLike<{ data: T; error: DbError | null }>): Promise<NonNullable<T>> {
  const { data, error } = await query;
  if (!error) return data as NonNullable<T>;
  const status = userFacing[error.code ?? ""];
  if (status) {
    const internal = error.message.includes("violates check constraint");
    throw new ApiError(status, "rejected", internal ? "That value is not allowed." : error.message);
  }
  if (error.code === "23505") throw new ApiError(409, "duplicate", "A record like this already exists.");
  if (error.code === "23503") throw new ApiError(400, "invalid_reference", "A referenced record does not exist.");
  if (error.code === "PGRST116") throw new ApiError(404, "not_found", "Record not found.");
  if (error.code === "42501") throw new ApiError(403, "forbidden", "You do not have access to that record.");
  throw new Error(`Database error ${error.code ?? ""}: ${error.message}`);
}
