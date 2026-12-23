import {getTestOwner} from "@/lib/line/test-owner";
import {testServer} from "@/lib/ai/test-server";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers});
export async function GET(){
 const ctx=await getTestOwner();if(!ctx)return json({error:"ไม่มีสิทธิ์ใช้งาน"},403);
 const svc=testServer();if(!svc)return json({error:"ระบบยังไม่พร้อม"},503);
 const [web,line,linked]=await Promise.all([
  svc.from("web_chat_customers").select("id,display_name,line_user_id").eq("owner_id",ctx.owner).order("created_at",{ascending:false}).limit(100),
  svc.from("line_test_inbox").select("line_user_id").eq("owner_id",ctx.owner).order("occurred_at",{ascending:false}).limit(500),
  ctx.db.from("synapse_test_customer_identities").select("customer_id,channel,identity_key").eq("owner_id",ctx.owner)
 ]);
 if(web.error||line.error||linked.error)return json({error:"โหลดช่องทางไม่สำเร็จ"},503);
 const seen=new Set<string>(),identities:{channel:string;identity_key:string;label:string}[]=[];
 for(const c of web.data){identities.push({channel:"web",identity_key:c.id,label:c.display_name||"ลูกค้าเว็บแชต"});seen.add(c.line_user_id);identities.push({channel:"line",identity_key:c.line_user_id,label:c.display_name||"ลูกค้า LINE"});}
 for(const c of line.data){if(!seen.has(c.line_user_id)){seen.add(c.line_user_id);identities.push({channel:"line",identity_key:c.line_user_id,label:"ลูกค้า LINE "+c.line_user_id.slice(-6)});}}
 return json({identities,links:linked.data});
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return json({error:"คำขอไม่ถูกต้อง"},403);
 const ctx=await getTestOwner();if(!ctx)return json({error:"ไม่มีสิทธิ์ใช้งาน"},403);
 const svc=testServer();if(!svc)return json({error:"ระบบยังไม่พร้อม"},503);
 let b;try{b=await req.json();}catch{return json({error:"คำขอไม่ถูกต้อง"},400);}
 const uuid=/^[a-f0-9-]{36}$/i,lineId=/^U[0-9a-f]{32}$/;
 if(!b||b.confirmed!==true||typeof b.customerId!=="string"||!uuid.test(b.customerId)||typeof b.identityKey!=="string"||!(b.channel==="web"?uuid.test(b.identityKey):b.channel==="line"&&lineId.test(b.identityKey)))return json({error:"กรุณายืนยันข้อมูลลูกค้าและช่องทาง"},400);
 const {error}=await svc.rpc("crm_link_customer_identity",{p_owner:ctx.owner,p_customer:b.customerId,p_channel:b.channel,p_key:b.identityKey});
 return error?json({error:"ไม่พบตัวตนที่ยืนยันแล้ว หรือช่องทางนี้ถูกเชื่อมกับลูกค้าอื่น ระบบไม่ย้ายประวัติอัตโนมัติ"},409):json({linked:true});
}
