import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseConfig } from "@/lib/supabase/server";

function loginRedirect(request: Request, error: string) {
  const url = new URL("/", request.url);
  url.searchParams.set("error", error);
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const isAdminLogin = requestUrl.searchParams.get("as") === "admin";
  const allowedEmail = (isAdminLogin
    ? process.env.SUPER_ADMIN_EMAIL
    : process.env.FIRST_OWNER_EMAIL)?.trim().toLowerCase();

  if (!hasSupabaseConfig() || !allowedEmail) {
    return loginRedirect(request, "setup-missing");
  }

  if (!code) {
    return loginRedirect(request, "auth-failed");
  }

  const supabase = await createClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return loginRedirect(request, "auth-failed");
  }

  const { data, error: userError } = await supabase.auth.getUser();
  const signedInEmail = data.user?.email?.trim().toLowerCase();

  if (userError || !signedInEmail || signedInEmail !== allowedEmail) {
    await supabase.auth.signOut();
    return loginRedirect(request, "owner-only");
  }

  return NextResponse.redirect(new URL(isAdminLogin ? "/admin" : "/owner", request.url));
}
