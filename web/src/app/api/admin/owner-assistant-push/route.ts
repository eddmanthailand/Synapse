import {getTestOwner} from "@/lib/line/test-owner";
import {pushConfiguration,validatePushSubscription,validatePushEndpoint,sendOwnerDevicePush} from "@/lib/owner-assistant-notifications";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers});
export async function GET(){const ctx=await getTestOwner();if(!ctx)return reply({error:"ไม่มีสิทธิ์"},403);return reply({publicKey:pushConfiguration()?.publicKey??null});}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({error:"คำขอไม่ถูกต้อง"},403);
 const ctx=await getTestOwner();if(!ctx)return reply({error:"ไม่มีสิทธิ์"},403);
 let raw;try{raw=await req.json();}catch{return reply({error:"ข้อมูลไม่ถูกต้อง"},400);}
 const action=raw?.action;
 if(action==="disable"){
  const endpoint=validatePushEndpoint(raw.endpoint);if(!endpoint)return reply({error:"ข้อมูลอุปกรณ์ไม่ถูกต้อง"},400);
  const {error}=await ctx.db.from("owner_assistant_push_devices").delete().eq("owner_id",ctx.owner).eq("endpoint",endpoint);
  return error?reply({error:"ปิดการแจ้งเตือนไม่สำเร็จ"},503):reply({ok:true});
 }
 if(action==="status"){
  const endpoint=validatePushEndpoint(raw?.endpoint);if(!endpoint)return reply({error:"ข้อมูลอุปกรณ์ไม่ถูกต้อง"},400);
  const {data,error}=await ctx.db.from("owner_assistant_push_devices").select("endpoint").eq("owner_id",ctx.owner).eq("endpoint",endpoint).maybeSingle();
  return error?reply({error:"ตรวจสถานะไม่สำเร็จ"},503):reply({enabled:!!data});
 }
 if(!pushConfiguration())return reply({error:"ยังไม่ได้เปิดระบบแจ้งเตือน"},503);
 const sub=validatePushSubscription(raw?.subscription);if(!sub)return reply({error:"ข้อมูลอุปกรณ์ไม่ถูกต้อง"},400);
 if(action==="test"){
  const {data,error}=await ctx.db.from("owner_assistant_push_devices").select("endpoint,p256dh,auth_key,expiration_time").eq("owner_id",ctx.owner).eq("endpoint",sub.endpoint).maybeSingle();
  if(error||!data)return reply({error:"ยังไม่ได้เปิดการแจ้งเตือนบนอุปกรณ์นี้"},409);
  const state=await sendOwnerDevicePush({endpoint:data.endpoint,expirationTime:data.expiration_time,keys:{p256dh:data.p256dh,auth:data.auth_key}},crypto.randomUUID());
  return state==="accepted"?reply({ok:true}):reply({error:"ยังส่งการแจ้งเตือนไม่สำเร็จ"},502);
 }
 if(action!=="enable")return reply({error:"คำขอไม่ถูกต้อง"},400);
 const {data,error}=await ctx.db.from("owner_assistant_push_devices").select("endpoint").eq("owner_id",ctx.owner).limit(6);
 if(error||!data)return reply({error:"ตรวจอุปกรณ์ไม่สำเร็จ"},503);
 if(data.length>=5&&!data.some(d=>d.endpoint===sub.endpoint))return reply({error:"เปิดแจ้งเตือนได้สูงสุด 5 อุปกรณ์"},409);
 const saved=await ctx.db.from("owner_assistant_push_devices").upsert({owner_id:ctx.owner,endpoint:sub.endpoint,p256dh:sub.keys.p256dh,auth_key:sub.keys.auth,expiration_time:sub.expirationTime,updated_at:new Date().toISOString()},{onConflict:"owner_id,endpoint"});
 return saved.error?reply({error:"บันทึกอุปกรณ์ไม่สำเร็จ"},503):reply({ok:true});
}
