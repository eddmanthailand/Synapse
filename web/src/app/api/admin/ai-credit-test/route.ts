import { getTestOwner } from "@/lib/line/test-owner";
export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"private, no-store"};
export async function GET() {
  const ctx = await getTestOwner();
  if (!ctx) return Response.json({error:"ไม่มีสิทธิ์ใช้งาน"},{status:403,headers});
  const [summary,ledger,usage] = await Promise.all([
    ctx.db.rpc("get_ai_credit_test_summary").single(),
    ctx.db.from("ai_credit_test_ledger").select("operation_id,kind,amount_microthb,created_at").eq("owner_id",ctx.owner).order("created_at",{ascending:false}).limit(100),
    ctx.db.from("ai_credit_test_usage").select("request_id,feature,model,input_tokens,output_tokens,charged_microthb,status,created_at").eq("owner_id",ctx.owner).order("created_at",{ascending:false}).limit(100),
  ]);
  if (summary.error || ledger.error || usage.error) return Response.json({error:"ไม่สามารถโหลดบัญชีเครดิตได้"},{status:503,headers});
  // Postgres numeric amounts are converted only for display, never used to authorize spend in the browser.
  return Response.json({summary:summary.data,ledger:ledger.data,usage:usage.data},{headers});
}
