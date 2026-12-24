import {getTestOwner} from "@/lib/line/test-owner";
import {testServer} from "@/lib/ai/test-server";
import {readChatProfile,readChatNames,updateLinkedChatCustomer,updateLinkedManagerUrl,validChatIdentity,isChatProfileField} from "@/lib/owner-chat-profile";
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private,no-store"}});
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const ctx=await getTestOwner(),db=testServer();if(!ctx||!db)return json({error:"ไม่มีสิทธิ์ใช้งาน"},403);
 const params=new URL(request.url).searchParams,channel=params.get("channel"),key=params.get("identity");
 if(channel!=="web"&&channel!=="line")return json({error:"ช่องทางไม่ถูกต้อง"},400);
 try{
  if(key){if(!validChatIdentity(channel,key))return json({error:"ตัวตนไม่ถูกต้อง"},400);return json(await readChatProfile(db,ctx.owner,channel,key));}
  const keys=params.getAll("key");if(keys.length>200||keys.some(k=>!validChatIdentity(channel,k)))return json({error:"รายการไม่ถูกต้อง"},400);
  return json({names:await readChatNames(db,ctx.owner,channel,keys)});
 }catch{return json({error:"ยังอ่านทะเบียนลูกค้าไม่ได้"},503)}
}
export async function PUT(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return json({error:"คำขอไม่ถูกต้อง"},403);
 const ctx=await getTestOwner(),db=testServer();if(!ctx||!db)return json({error:"ไม่มีสิทธิ์ใช้งาน"},403);
 const b=await request.json().catch(()=>null);
 if(!b||b.confirmed!==true||(b.channel!=="web"&&b.channel!=="line")||!validChatIdentity(b.channel,b.identityKey)||typeof b.customerId!=="string"||!(isChatProfileField(b.field)||b.field==="line_manager_url")||(b.expectedValue!==null&&typeof b.expectedValue!=="string")||!(b.value===null||typeof b.value==="string"))return json({error:"กรุณาตรวจสอบและยืนยันชื่อ"},400);
 try{return json({ok:true,profile:b.field==="line_manager_url"?await updateLinkedManagerUrl(db,ctx.owner,b.channel,b.identityKey,b.customerId,b.expectedValue,b.value):await updateLinkedChatCustomer(db,ctx.owner,b.channel,b.identityKey,b.customerId,b.field,b.expectedValue,b.value)})}
 catch{return json({error:"ข้อมูลเปลี่ยนหรือบันทึกไม่ได้ กรุณาโหลดใหม่"},409)}
}