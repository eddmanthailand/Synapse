import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { parseTestWebhook, validSignature } from "../src/lib/line/webhook";

const secret = "fictional-test-key";
const destination = "U" + "a".repeat(32);
const userId = "U" + "b".repeat(32);
const event = { type: "message", timestamp: 1808500000000,
  source: { type: "user", userId }, webhookEventId: "fixture-1",
  message: { id: "test-message-01", type: "text", text: "ทดสอบราคา" },
  replyToken: "do-not-store" };
const encode = (obj: unknown) => Buffer.from(JSON.stringify(obj));
const raw = encode({ destination, events: [event] });
const signature = createHmac("sha256", secret).update(raw).digest("base64");

test("signature requires untampered original bytes", () => {
  assert.equal(validSignature(raw, signature, secret), true);
  assert.equal(validSignature(Buffer.concat([raw, Buffer.from(" ")]), signature, secret), false);
  assert.equal(validSignature(raw, signature, "other-secret"), false);
  assert.equal(validSignature(raw, null, secret), false);
});
test("correct destination, exact text and scoped identity, no reply token", () => {
  const entries = parseTestWebhook(raw, destination);
  assert.equal(entries?.length, 1);
  assert.equal(entries?.[0].body, "ทดสอบราคา");
  assert.equal(entries?.[0].line_user_id, userId);
  assert.equal(entries?.[0].line_message_id, event.message.id);
  assert.equal(JSON.stringify(entries).includes("do-not-store"), false);
  assert.equal(parseTestWebhook(raw, "U" + "c".repeat(32)), null);
});
test("verification request, group exclusion and malformed message handling", () => {
  assert.deepEqual(parseTestWebhook(encode({ destination, events: [] }), destination), []);
  assert.deepEqual(parseTestWebhook(encode({ destination,
    events: [{ ...event, source: { type: "group", userId } }] }), destination), []);
  assert.equal(parseTestWebhook(encode({ destination, events: [{ ...event, message: {} }] }), destination), null);
});
test("unsend content removed and nontext message not downloaded", () => {
  const unsent = parseTestWebhook(encode({ destination, events: [{
    ...event, type: "unsend", unsend: { messageId: event.message.id }, webhookEventId: "fixture-2",
  }] }), destination);
  assert.equal(unsent?.[0].message_type, "unsent");
  assert.equal(unsent?.[0].body, null);
  const image = parseTestWebhook(encode({ destination, events: [{
    ...event, message: { id: "image", type: "image" },
  }] }), destination);
  assert.equal(image?.[0].body, null);
});

test("webhook handler rejects tamper, accepts verification, persists only the scoped message", async () => {
  // Use a fake Supabase HTTP endpoint; no external request or real secrets.
  const savedFetch = globalThis.fetch;
  const env = { SYNAPSE_LINE_TEST_CHANNEL_SECRET: secret,
    SYNAPSE_LINE_TEST_DESTINATION: destination,
    SYNAPSE_LINE_TEST_OWNER_ID: "00000000-0000-4000-8000-000000000001",
    NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid",
    SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY: "sb_secret_fictional" };
  const previous = Object.fromEntries(Object.keys(env).map(key => [key,process.env[key]]));
  Object.assign(process.env, env);
  const submitted: { data: Record<string, unknown>; prefer: string | null }[] = [];
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    assert.equal(new URL(request.url).pathname, "/rest/v1/line_test_inbox");
    submitted.push({ data: await request.json(), prefer: request.headers.get("Prefer") });
    return new Response(null, { status: 201 });
  };
  try {
    const { POST } = await import("../src/app/api/webhooks/line/test/route");
    const req = (body: Buffer, sig: string | null) => new Request("https://example.invalid/webhook", {
      method: "POST", body: new Uint8Array(body), headers: sig ? { "x-line-signature": sig } : {},
    });
    const sign = (body: Buffer) => createHmac("sha256", secret).update(body).digest("base64");
    assert.equal((await POST(req(raw, null))).status, 401);
    assert.equal(submitted.length, 0);
    const verify = encode({ destination, events: [] });
    assert.equal((await POST(req(verify, sign(verify)))).status, 200);
    assert.equal(submitted.length, 0);
    const wrong = encode({ destination: "U" + "c".repeat(32), events: [event] });
    assert.equal((await POST(req(wrong, sign(wrong)))).status, 400);
    assert.equal((await POST(req(raw, signature))).status, 200);
    assert.equal(submitted.length, 1);
    assert.equal(submitted[0].data.owner_id, env.SYNAPSE_LINE_TEST_OWNER_ID);
    assert.equal(submitted[0].data.destination, destination);
    assert.equal(submitted[0].data.body, event.message.text);
    assert.match(submitted[0].prefer ?? "", /ignore-duplicates/);
    const unsend = encode({ destination, events: [{ ...event,
      type: "unsend", webhookEventId: "fixture-2", unsend: { messageId: event.message.id } }] });
    assert.equal((await POST(req(unsend, sign(unsend)))).status, 200);
    assert.equal(submitted[1].data.body, null);
    assert.match(submitted[1].prefer ?? "", /merge-duplicates/);
  } finally {
    globalThis.fetch = savedFetch;
    for (const [key,value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("backend verifies token belongs specifically to test OA", async () => {
  const savedFetch = globalThis.fetch;
  const previous = process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN;
  process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN = "fictional-token";
  const { resolveTestDestination } = await import("../src/lib/line/test-account");
  let basicId = "@other-account";
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), "https://api.line.me/v2/bot/info");
    assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer " + process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN);
    return Response.json({ basicId, userId: destination });
  };
  try {
    assert.equal(await resolveTestDestination(), null);
    basicId = "@381nncre";
    assert.equal(await resolveTestDestination(), destination);
    process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN = "rotated-fictional-token";
    basicId = "@other-account";
    assert.equal(await resolveTestDestination(), null);
  } finally {
    globalThis.fetch = savedFetch;
    if (previous === undefined) delete process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN;
    else process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN = previous;
  }
});
