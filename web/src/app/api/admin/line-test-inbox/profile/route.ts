import { getTestOwner } from "@/lib/line/test-owner";
import { resolveTestDestination } from "@/lib/line/test-account";
import { isLineUserId } from "@/lib/line/webhook";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
export async function GET(request: Request) {
  const ctx = await getTestOwner();
  if (!ctx) return Response.json({ error: "ไม่มีสิทธิ์" }, { status: 403, headers });
  const userId = new URL(request.url).searchParams.get("userId");
  if (!isLineUserId(userId)) return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400, headers });
  const destination = await resolveTestDestination();
  const token = process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN;
  if (!destination || !token) return Response.json({ profile: null }, { headers });
  // Only look up a sender already present in this authenticated owner's test inbox.
  const { data, error } = await ctx.db.from("line_test_inbox").select("line_user_id")
    .eq("owner_id", ctx.owner).eq("destination", destination).eq("line_user_id", userId).limit(1);
  if (error) return Response.json({ error: "โหลดข้อมูลไม่ได้" }, { status: 503, headers });
  if (!data?.length) return Response.json({ error: "ไม่พบลูกค้า" }, { status: 404, headers });
  try {
    const r = await fetch("https://api.line.me/v2/bot/profile/" + userId, {
      headers: { Authorization: "Bearer " + token }, cache: "no-store", signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return Response.json({ profile: null }, { headers });
    const profile = await r.json() as {userId?:unknown;displayName?:unknown};
    if (profile.userId !== userId || typeof profile.displayName !== "string")
      return Response.json({ profile: null }, { headers });
    return Response.json({ profile: { displayName: profile.displayName.slice(0, 200) } }, { headers });
  } catch { return Response.json({ profile: null }, { headers }); }
}
