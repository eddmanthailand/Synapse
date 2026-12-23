import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Only the HTTP-referrer-restricted browser credential belongs here.
// No service account, private API key or account-wide credential is returned.
export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  if (!hasSupabaseConfig() || !process.env.SUPER_ADMIN_EMAIL)
    return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403, headers });
  const db = await createClient();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user || data.user.email?.trim().toLowerCase() !== process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase())
    return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403, headers });
  const key = process.env.GOOGLE_MAPS_BROWSER_KEY?.trim();
  return Response.json({ browserKey: key || null }, { headers });
}
