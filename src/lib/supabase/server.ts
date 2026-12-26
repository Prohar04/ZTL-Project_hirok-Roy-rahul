import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { Database } from "@/types/database";

import { getSupabaseEnv } from "./env";

type CookieStore = Awaited<ReturnType<typeof cookies>>;

/**
 * Builds a client from an already-read cookie store. Every request carries APP_SERVER_KEY, which RLS
 * requires for writes, so a browser holding only the user's token cannot write.
 */
export function clientFor(cookieStore: CookieStore, headers: Record<string, string> = {}) {
  const { url, publishableKey } = getSupabaseEnv();
  return createServerClient<Database>(url, publishableKey, {
    global: { headers: { "x-app-key": process.env.APP_SERVER_KEY ?? "", ...headers } },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components cannot write cookies; src/proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/** Supabase client for Server Components, Server Actions and Route Handlers. Create one per request. */
export async function createClient(headers?: Record<string, string>) {
  return clientFor(await cookies(), headers);
}

export type Db = ReturnType<typeof clientFor>;
