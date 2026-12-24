import { after } from "next/server";
import { runTestAi } from "@/lib/ai/test-reply";
import { createClient } from "@supabase/supabase-js";
import { parseTestWebhook, validSignature } from "@/lib/line/webhook";
import { recordQuoteRequest } from "@/lib/chat-quote-requests";
import { validReadToken } from "@/lib/line/read-receipt";
import { resolveTestDestination } from "@/lib/line/test-account";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = process.env.SYNAPSE_LINE_TEST_CHANNEL_SECRET;
  const owner = process.env.SYNAPSE_LINE_TEST_OWNER_ID;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY;
  if (!secret || !owner || !url || !key)
    return new Response("Test integration not configured", { status: 503 });
  const maxSize = 1_000_000;
  if (Number(request.headers.get("content-length") || 0) > maxSize)
    return new Response("Too large", { status: 413 });
  let raw: Buffer;
  try { raw = Buffer.from(await request.arrayBuffer()); }
  catch { return new Response("Invalid request", { status: 400 }); }
  if (raw.length > maxSize) return new Response("Too large", { status: 413 });
  if (!validSignature(raw, request.headers.get("x-line-signature"), secret))
    return new Response("Invalid signature", { status: 401 });
  const destination = await resolveTestDestination();
  if (!destination) return new Response("Test bot identity not configured", { status: 503 });
  const entries = parseTestWebhook(raw, destination);
  if (!entries) return new Response("Invalid webhook or destination", { status: 400 });
  // LINE sends a signed events: [] verification request. No DB writes for verification.
  if (!entries.length) return new Response("OK");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  // The message ID is a tenant + channel scoped idempotency key. Unsend is a tombstone:
  // later redeliveries of the original message can never restore its text.
  for (const entry of entries) {
    const { error } = await db.from("line_test_inbox").upsert(
      { ...entry, owner_id: owner, destination },
      { onConflict: "owner_id,destination,line_message_id", ignoreDuplicates: entry.message_type !== "unsent" },
    );
    if (error) return new Response("Unable to persist event", { status: 503 });
    if(entry.message_type==="text"&&entry.body)await recordQuoteRequest(db,owner,"line",entry.line_user_id,entry.line_message_id,entry.body,entry.occurred_at);
  }
  const latestByUser=new Map<string,typeof entries[number]>();
  for(const entry of entries) if(entry.message_type==="text"&&(!latestByUser.has(entry.line_user_id)||entry.occurred_at>latestByUser.get(entry.line_user_id)!.occurred_at)) latestByUser.set(entry.line_user_id,entry);
  // Only use the short-lived reply token from the verified raw webhook, never persist it.
  const tokens=new Map<string,string>();
  const readTokens=new Map<string,string>();
  for(const event of JSON.parse(raw.toString("utf8")).events) {
    if(event.type==="message"&&event.source?.type==="user"&&typeof event.message?.id==="string"&&validReadToken(event.message.markAsReadToken))readTokens.set(event.message.id,event.message.markAsReadToken);
    if(event.type==="message"&&event.source?.type==="user"&&typeof event.message?.id==="string"&&typeof event.replyToken==="string"&&/^[0-9a-zA-Z_-]{16,128}$/.test(event.replyToken))tokens.set(event.message.id,event.replyToken);
  }
  // Read tokens are distinct from reply tokens. Persist privately for explicit Owner reads.
  const readRows=entries.filter(entry=>entry.message_type!=="unsent"&&readTokens.has(entry.line_message_id)).map(entry=>({owner_id:owner,destination,line_message_id:entry.line_message_id,read_token:readTokens.get(entry.line_message_id)}));
  if(readRows.length)await db.from("line_test_read_tokens").upsert(readRows,{onConflict:"owner_id,destination,line_message_id",ignoreDuplicates:true});
  if(latestByUser.size&&tokens.size&&process.env.OPENROUTER_API_KEY)after(async()=>{
    await Promise.all([...latestByUser.values()].filter(entry=>tokens.has(entry.line_message_id)).map(entry=>runTestAi(owner,destination,entry.line_message_id,false,tokens.get(entry.line_message_id),readTokens.get(entry.line_message_id)).catch(()=>undefined)));
  });
  return new Response("OK");
}
