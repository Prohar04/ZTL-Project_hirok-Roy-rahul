import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseEnv, isSupabaseConfigured } from "./env";

/** Refreshes the Supabase session cookie. Called from src/proxy.ts on every matched request. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Lets the app run before credentials exist. The clients still throw, so no data is exposed.
  if (!isSupabaseConfigured()) return response;

  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        // Cache headers stop a CDN from serving one user's session to another.
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Keep this directly after createServerClient: it triggers the token refresh.
  await supabase.auth.getClaims();

  // Route protection goes here once the product defines its private routes. A redirect must copy the
  // cookies and cache headers from `response`, or the user is signed out.

  return response;
}
