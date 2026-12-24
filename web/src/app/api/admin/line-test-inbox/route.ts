import { resolveTestDestination } from "@/lib/line/test-account";
import { getTestOwner } from "@/lib/line/test-owner";
export const dynamic = "force-dynamic";
export async function GET() {
  const ctx = await getTestOwner();
  if (!ctx) return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 });
  const destination = await resolveTestDestination();
  if (!destination) return Response.json({ configured: false, controlReady:false,sendReady:false, messages: [] });
  const [incoming, outgoing, controls] = await Promise.all([
    ctx.db.from("line_test_inbox")
      .select("line_user_id,line_message_id,message_type,body,occurred_at")
      .eq("owner_id", ctx.owner).eq("destination", destination)
      .order("occurred_at", { ascending: false }).limit(200),
    ctx.db.from("line_test_outbox")
      .select("line_user_id,request_id,body,status,created_at,author,message_payload")
      .eq("owner_id", ctx.owner).eq("destination", destination)
      .order("created_at", { ascending: false }).limit(200),
    ctx.db.from("line_test_ai_control").select("line_user_id,enabled,waiting,human_until").eq("owner_id",ctx.owner).eq("destination",destination),
  ]);
  if (incoming.error || outgoing.error || controls.error)
    return Response.json({ error: "โหลดประวัติ LINE ไม่สำเร็จ" }, { status: 503 });
  const messages = [
    ...(incoming.data ?? []).map(m => ({ ...m, from: "customer" })),
    ...(outgoing.data ?? []).map(m => ({ line_user_id: m.line_user_id,
      line_message_id: "out-" + m.request_id, request_id: m.request_id,
      message_type: "text", body: m.body, occurred_at: m.created_at, from: m.author === "ai" ? "ai" : "owner", status: m.status, rich: Array.isArray(m.message_payload)&&m.message_payload.some((p:{type?:string})=>p.type==="flex") })),
  ].sort((a,b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at)).slice(0,200);
  return Response.json({ configured: !!(process.env.SYNAPSE_LINE_TEST_CHANNEL_SECRET &&
    process.env.SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY && process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN),
    controlReady:!!process.env.SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY, sendReady:!!(process.env.SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY&&process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN), messages, controls:controls.data??[] }, { headers: { "Cache-Control": "private, no-store" } });
}
