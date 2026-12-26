import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

import { getSupabaseEnv } from "./env";

/**
 * A cookie-free client for requests with no visitor identity: the vendor portal and cron. It always acts
 * as `anon`, even when the browser also holds a workspace session.
 */
export function anonymousClient() {
  const { url, publishableKey } = getSupabaseEnv();
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-app-key": process.env.APP_SERVER_KEY ?? "" } },
  });
}
