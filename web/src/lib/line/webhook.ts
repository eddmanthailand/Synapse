import { createHmac, timingSafeEqual } from "node:crypto";

export const isLineUserId = (value: unknown): value is string =>
  typeof value === "string" && /^U[0-9a-f]{32}$/i.test(value);
const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 128;
export function validSignature(raw: Buffer, signature: string | null, secret: string) {
  if (!signature || !/^[A-Za-z0-9+/]{43}=$/.test(signature) || !secret) return false;
  const expected = createHmac("sha256", secret).update(raw).digest();
  const supplied = Buffer.from(signature, "base64");
  return supplied.length === expected.length && timingSafeEqual(expected, supplied);
}

type Entry = {
  line_user_id: string;
  line_message_id: string;
  webhook_event_id: string;
  message_type: string;
  body: string | null;
  occurred_at: string;
};
export function parseTestWebhook(raw: Buffer, destination: string): Entry[] | null {
  let data: unknown;
  try { data = JSON.parse(raw.toString("utf8")); } catch { return null; }
  if (!data || typeof data !== "object" || !("destination" in data) ||
      data.destination !== destination || !("events" in data) ||
      !Array.isArray(data.events) || data.events.length > 1000) return null;
  const entries: Entry[] = [];
  for (const event of data.events) {
    if (!event || typeof event !== "object") return null;
    // Groups, rooms and non-message events are intentionally out of this test slice.
    if (event.type !== "message" && event.type !== "unsend") continue;
    if (event.source?.type !== "user") continue;
    if (!isLineUserId(event.source.userId) || !isId(event.webhookEventId) ||
        !Number.isSafeInteger(event.timestamp) || event.timestamp < 0 ||
        event.timestamp > 8.64e15) return null;
    const unsent = event.type === "unsend";
    const content = unsent ? event.unsend : event.message;
    const messageId = unsent ? content?.messageId : content?.id;
    const kind = unsent ? "unsent" : content?.type;
    if (!isId(messageId) || typeof kind !== "string" || !/^[a-zA-Z]{1,50}$/.test(kind)) return null;
    const body = kind === "text" ? content.text : null;
    if (kind === "text" && (typeof body !== "string" || body.length > 10000)) return null;
    entries.push({
      line_user_id: event.source.userId, line_message_id: messageId,
      webhook_event_id: event.webhookEventId, message_type: kind, body,
      occurred_at: new Date(event.timestamp).toISOString(),
    });
  }
  return entries;
}
