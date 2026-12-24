import {getTestOwner} from "@/lib/line/test-owner";
import {resolveTestDestination} from "@/lib/line/test-account";
import {isLineUserId} from "@/lib/line/webhook";
import {testServer} from "@/lib/ai/test-reply";
export const dynamic="force-dynamic";
export async function POST(request:Request) {
  const ctx=await getTestOwner();
  if(!ctx||!request.headers.get("content-type")?.includes("application/json")||(request.headers.get("origin")&&request.headers.get("origin")!==new URL(request.url).origin))return Response.json({error:"ไม่มีสิทธิ์"},{status:403});
  const body=await request.json().catch(()=>null);
  if(!body||!isLineUserId(body.userId)||typeof body.enabled!=="boolean")return Response.json({error:"ข้อมูลไม่ถูกต้อง"},{status:400});
  const db=testServer(),destination=await resolveTestDestination();
  if(!db||!destination)return Response.json({error:"ยังไม่เชื่อม LINE"},{status:503});
  const {data,error}=await ctx.db.from("line_test_inbox").select("line_message_id").eq("owner_id",ctx.owner).eq("destination",destination).eq("line_user_id",body.userId).limit(1);
  if(error||!data?.length)return Response.json({error:"ไม่พบลูกค้า"},{status:404});
  if(body.enabled){
    const [rule,summary]=await Promise.all([db.from("ai_credit_test_rules").select("enabled").eq("feature","chat_reply").maybeSingle(),ctx.db.rpc("get_ai_credit_test_summary").single()]);
    const s=summary.data as {balance_microthb:number;held_microthb:number;review_count:number}|null;
    if(rule.error||!rule.data?.enabled||summary.error||!s||Number(s.review_count)>0||Number(s.balance_microthb)<=Number(s.held_microthb))return Response.json({error:"AI Credit ไม่พร้อมใช้งาน"},{status:409});
  }
  const row={owner_id:ctx.owner,destination,line_user_id:body.userId,enabled:body.enabled,waiting:false,human_until:null,updated_at:new Date().toISOString()};
  if(Object.hasOwn(body,"expectedUpdatedAt")){
   const v=body.expectedUpdatedAt;if(v!==null&&typeof v!=="string")return Response.json({error:"รุ่นข้อมูลไม่ถูกต้อง"},{status:400});
   const saved=v===null?await db.from("line_test_ai_control").insert(row).select("enabled").maybeSingle():await db.from("line_test_ai_control").update(row).eq("owner_id",ctx.owner).eq("destination",destination).eq("line_user_id",body.userId).eq("updated_at",v).select("enabled").maybeSingle();
   return saved.error||!saved.data?Response.json({error:"ข้อมูลเปลี่ยนแล้ว กรุณาตรวจใหม่"},{status:409}):Response.json({ok:true});
  }
  const write=await db.from("line_test_ai_control").upsert(row,{onConflict:"owner_id,destination,line_user_id"});
  return write.error?Response.json({error:"บันทึกไม่สำเร็จ"},{status:503}):Response.json({ok:true});
}
