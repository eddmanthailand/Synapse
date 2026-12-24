import {recordAssistantDelivery} from "@/lib/owner-assistant-delivery";
import { createClient } from "@supabase/supabase-js";
import { getTestOwner } from "@/lib/line/test-owner";
import { resolveTestDestination } from "@/lib/line/test-account";
import { retryWindowOpen, sendTestPush, validatePushInput } from "@/lib/line/push";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const ctx = await getTestOwner();
  if (!ctx) return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 });
  if (!request.headers.get("content-type")?.includes("application/json") ||
      (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin))
    return Response.json({ error: "ช่องทางส่งไม่ถูกต้อง" }, { status: 403 });
  let input;
  try { input = validatePushInput(await request.json()); } catch { input = null; }
  if (!input) return Response.json({ error: "ข้อมูลข้อความไม่ถูกต้อง" }, { status: 400 });
  const destination = await resolveTestDestination();
  const token = process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN;
  const key = process.env.SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!destination || !token || !key || !url)
    return Response.json({ error: "ยังไม่พร้อมส่ง LINE" }, { status: 503 });
  // Never permit a client to send to arbitrary LINE users. The recipient must have messaged this exact test bot.
  const { data: inbound, error: lookup } = await ctx.db.from("line_test_inbox")
    .select("line_message_id").eq("owner_id", ctx.owner).eq("destination", destination)
    .eq("line_user_id", input.userId).limit(1).maybeSingle();
  if (lookup) return Response.json({ error: "ตรวจสอบผู้รับไม่สำเร็จ" }, { status: 503 });
  if (!inbound) return Response.json({ error: "ไม่พบผู้รับในกล่องข้อความทดสอบ" }, { status: 404 });

  const server = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  // A manual reply takes over this room temporarily, without disabling the Owner's AI preference.
  const humanUntil=new Date(Date.now()+600000).toISOString();
  const pause=await server.from("line_test_ai_control").update({human_until:humanUntil,waiting:false,updated_at:new Date().toISOString()}).eq("owner_id",ctx.owner).eq("destination",destination).eq("line_user_id",input.userId).select("line_user_id");
  if(pause.error)return Response.json({error:"พัก AI ก่อนส่งไม่สำเร็จ"},{status:503});
  if(!pause.data?.length){const inserted=await server.from("line_test_ai_control").upsert({owner_id:ctx.owner,destination,line_user_id:input.userId,enabled:false,human_until:humanUntil},{onConflict:"owner_id,destination,line_user_id",ignoreDuplicates:true});if(inserted.error)return Response.json({error:"พัก AI ก่อนส่งไม่สำเร็จ"},{status:503});}
  const row = { owner_id: ctx.owner, destination, line_user_id: input.userId,
    request_id: input.requestId, body: input.text, author: "owner" };
  const { error: insert } = await server.from("line_test_outbox").upsert(row, {
    onConflict: "owner_id,destination,request_id", ignoreDuplicates: true,
  });
  if (insert) return Response.json({ error: "บันทึกร่างก่อนส่งไม่สำเร็จ" }, { status: 503 });
  const scoped = () => server.from("line_test_outbox")
    .select("line_user_id,body,status,created_at,author")
    .eq("owner_id", ctx.owner).eq("destination", destination).eq("request_id", input.requestId).single();
  const { data: saved, error: read } = await scoped();
  if (read || !saved) return Response.json({ error: "ตรวจประวัติการส่งไม่สำเร็จ" }, { status: 503 });
  if (saved.author !== "owner" || saved.line_user_id !== input.userId || saved.body !== input.text)
    return Response.json({ error: "รหัสข้อความนี้ถูกใช้กับข้อความอื่นแล้ว" }, { status: 409 });
  if (saved.status === "accepted" || saved.status === "failed")
    return Response.json({ status: saved.status,receiptSaved:saved.status==="accepted"?await recordAssistantDelivery(server,ctx.owner,input.requestId,"line"):undefined });
  if (!retryWindowOpen(saved.created_at))
    return Response.json({ status: "unknown", expired: true });
  const result = await sendTestPush(input, token);
  const { error: update } = await server.from("line_test_outbox").update({
    status: result.status, line_request_id: result.lineRequestId,
    line_message_id: result.lineMessageId, updated_at: new Date().toISOString(),
  }).eq("owner_id", ctx.owner).eq("destination", destination).eq("request_id", input.requestId)
    .neq("status", "accepted");
  if (update) return Response.json({ status: "unknown" }, { status: 503 });
  // A concurrent accepted retry takes precedence over a failed or ambiguous response.
  const { data: final } = await scoped();
  return Response.json({ status: final?.status ?? "unknown",receiptSaved:final?.status==="accepted"?await recordAssistantDelivery(server,ctx.owner,input.requestId,"line"):undefined });
}
