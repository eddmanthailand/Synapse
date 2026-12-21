import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseConfig } from "@/lib/supabase/server";

function appOrigin(request: Request) {
  const previewHost = process.env.CODEX_PREVIEW_HOST?.trim();

  // The preview host is supplied by the trusted environment at server startup.
  // Prefer it over request.url, which can expose the internal 0.0.0.0 origin.
  if (previewHost) {
    return `https://${previewHost}`;
  }

  return new URL(request.url).origin;
}

function loginRedirect(request: Request, error: string, isAdminLogin: boolean) {
  const url = new URL(isAdminLogin ? "/admin/login" : "/", appOrigin(request));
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
    return loginRedirect(request, "setup-missing", isAdminLogin);
  }

  if (!code) {
    return loginRedirect(request, "auth-failed", isAdminLogin);
  }

  const supabase = await createClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return loginRedirect(request, "auth-failed", isAdminLogin);
  }

  const { data, error: userError } = await supabase.auth.getUser();
  const signedInEmail = data.user?.email?.trim().toLowerCase();

  if (userError || !signedInEmail || signedInEmail !== allowedEmail) {
    await supabase.auth.signOut();
    return loginRedirect(request, isAdminLogin ? "admin-only" : "owner-only", isAdminLogin);
  }

  return NextResponse.redirect(new URL(isAdminLogin ? "/admin" : "/owner", appOrigin(request)));
}
