import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseConfig } from "@/lib/supabase/server";
import { getPublicAppOrigin } from "@/lib/public-app-origin";

function appOrigin(request: Request) {
  // Prefer a trusted public host over request.url, which may be internal.
  return getPublicAppOrigin(request.headers) ?? new URL(request.url).origin;
}

function loginRedirect(request: Request, error: string, isAdminLogin: boolean) {
  const url = new URL(isAdminLogin ? "/admin/login" : "/", appOrigin(request));
  url.searchParams.set("error", error);
  const next=new URL(request.url).searchParams.get("next");
  if(isAdminLogin&&(next==="assistant"||next==="assistant-install"))url.searchParams.set("next",next);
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
    return loginRedirect(request, "setup-missing", isAdminLogin);
  }

  if (!code) {
    const error = requestUrl.searchParams.has("error")
      ? "oauth-provider-error"
      : "auth-code-missing";
    return loginRedirect(request, error, isAdminLogin);
  }

  const supabase = await createClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return loginRedirect(request, "auth-exchange-failed", isAdminLogin);
  }

  const { data, error: userError } = await supabase.auth.getUser();
  const signedInEmail = data.user?.email?.trim().toLowerCase();

  if (userError || !signedInEmail || signedInEmail !== allowedEmail) {
    await supabase.auth.signOut();
    return loginRedirect(request, isAdminLogin ? "admin-only" : "owner-only", isAdminLogin);
  }

  return NextResponse.redirect(new URL(isAdminLogin ? (requestUrl.searchParams.get("next")==="assistant-install"?"/admin/owner-assistant-mobile/install":requestUrl.searchParams.get("next")==="assistant"?"/admin/owner-assistant-mobile":"/admin") : "/owner", appOrigin(request)));
}
