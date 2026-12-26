import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

import { getSupabaseEnv } from "./env";

/**
 * Bypasses RLS. Only for trusted server jobs with no visitor (cron): every query must be scoped to a
 * workspace. Never use it to answer a visitor's request. Null when the key is not configured.
 */
export function adminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return null;
  return createClient<Database>(getSupabaseEnv().url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-app-key": process.env.APP_SERVER_KEY ?? "", "x-system": "1", "x-actor-kind": "system" } },
  });
}
