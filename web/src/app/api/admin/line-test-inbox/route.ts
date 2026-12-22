import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { resolveTestDestination } from "@/lib/line/test-account";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!hasSupabaseConfig() || !process.env.SUPER_ADMIN_EMAIL)
    return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 });
  const db = await createClient();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user || data.user.email?.trim().toLowerCase() !==
      process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase())
    return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 });
  if (data.user.id !== process.env.SYNAPSE_LINE_TEST_OWNER_ID)
    return Response.json({ configured: false, messages: [] });
  const destination = await resolveTestDestination();
  if (!destination) return Response.json({ configured: false, messages: [] });
  const { data: messages, error: read } = await db.from("line_test_inbox")
    .select("line_user_id,line_message_id,message_type,body,occurred_at")
    .eq("owner_id", data.user.id)
    .eq("destination", destination)
    .order("occurred_at", { ascending: false }).limit(200);
  if (read) return Response.json({ error: "โหลดประวัติ LINE ไม่สำเร็จ" }, { status: 503 });
  return Response.json({ configured: !!(process.env.SYNAPSE_LINE_TEST_CHANNEL_SECRET &&
    destination && process.env.SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY),
    messages: messages ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
}
