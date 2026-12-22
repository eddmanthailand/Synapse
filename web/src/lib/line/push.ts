import { isLineUserId } from "./webhook";
export type PushStatus = "accepted" | "failed" | "unknown";
export type PushOutcome = {
  status: PushStatus;
  lineRequestId: string | null;
  lineMessageId: string | null;
};
const idempotencyKey = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validatePushInput(input: unknown): { requestId: string; userId: string; text: string } | null {
  if (!input || typeof input !== "object") return null;
  const { requestId, userId, text } = input as Record<string, unknown>;
  if (typeof requestId !== "string" || !idempotencyKey.test(requestId) ||
      !isLineUserId(userId) || typeof text !== "string" ||
      !text.trim() || text.length > 5000) return null;
  return { requestId, userId, text: text.trim() };
}
export const retryWindowOpen = (createdAt: string, now = Date.now()) =>
  now - Date.parse(createdAt) < 23 * 60 * 60 * 1000;
const outcome = (status: PushStatus): PushOutcome => ({
  status, lineRequestId: null, lineMessageId: null,
});
export async function sendTestPush(input: { requestId: string; userId: string; text: string }, token: string): Promise<PushOutcome> {
  if (!validatePushInput(input) || !token) return outcome("failed");
  try {
    const response = await fetch("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json",
        "X-Line-Retry-Key": input.requestId },
      body: JSON.stringify({ to: input.userId, messages: [{ type: "text", text: input.text }] }),
      signal: AbortSignal.timeout(8000),
    });
    const acceptedId = response.headers.get("x-line-accepted-request-id");
    if (response.ok || (response.status === 409 && acceptedId)) {
      const result = await response.json().catch(() => ({}));
      return { status: "accepted", lineRequestId: acceptedId ?? response.headers.get("x-line-request-id"),
        lineMessageId: typeof result?.sentMessages?.[0]?.id === "string" ? result.sentMessages[0].id : null };
    }
    // Unknown means retry only the original request ID, never issue a new ID automatically.
    return outcome(response.status >= 500 || response.status === 429 || response.status === 409 ? "unknown" : "failed");
  } catch { return outcome("unknown"); }
}
