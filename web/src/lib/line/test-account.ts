import { createHash } from "node:crypto";
import { isLineUserId } from "./webhook";

const testBasicId = "@381nncre";
let cached: { destination: string; expires: number; tokenHash: string } | null = null;

/** The optional access token identifies the bot via LINE's own API, never via its display name. */
export async function resolveTestDestination(): Promise<string | null> {
  const configured = process.env.SYNAPSE_LINE_TEST_DESTINATION;
  const token = process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN;
  if (configured && !isLineUserId(configured)) return null;
  if (!token) return configured || null;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  if (cached && cached.tokenHash === tokenHash && cached.expires > Date.now() && (!configured || configured === cached.destination))
    return cached.destination;
  try {
    const response = await fetch("https://api.line.me/v2/bot/info", {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const bot: { basicId?: unknown; userId?: unknown } = await response.json();
    if (bot.basicId !== testBasicId || !isLineUserId(bot.userId) ||
        (configured && configured !== bot.userId)) return null;
    cached = { destination: bot.userId, expires: Date.now() + 60_000, tokenHash };
    return bot.userId;
  } catch { return null; }
}
