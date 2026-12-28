import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      let destination = new URL("/onboarding", requestUrl.origin);
      if (next) {
        try {
          const candidate = new URL(next, requestUrl.origin);
          if (candidate.origin === requestUrl.origin) destination = candidate;
        } catch {
          // Invalid redirect targets fall back to the onboarding page.
        }
      }
      return NextResponse.redirect(destination);
    }
  }

  return NextResponse.redirect(new URL("/login?error=auth_callback", requestUrl.origin));
}
