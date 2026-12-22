import { createClient } from "@supabase/supabase-js";
import { parseTestWebhook, validSignature } from "@/lib/line/webhook";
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
  }
  return new Response("OK");
}
