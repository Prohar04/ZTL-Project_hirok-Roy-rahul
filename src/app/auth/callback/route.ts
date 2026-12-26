import { NextResponse, type NextRequest } from "next/server";

import { safeRedirectPath } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";

/** Exchanges the code from an OAuth or email link for a session, then redirects to `next`. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(safeRedirectPath(searchParams.get("next")), origin));
    }
    console.error("Auth code exchange failed:", error.message);
  }

  return NextResponse.redirect(new URL("/?auth_error=1", origin));
}
