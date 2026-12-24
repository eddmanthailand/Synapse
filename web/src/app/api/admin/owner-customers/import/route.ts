import {activeConversation} from "@/lib/owner-assistant-conversations-server";
import {recordAssistantReceipt} from "@/lib/owner-assistant-delivery";
import {getTestOwner} from "@/lib/line/test-owner";
import {testServer} from "@/lib/ai/test-server";
import {validateCustomers} from "@/lib/owner-customers";
import {readCustomerImportPreview} from "@/lib/owner-customer-import-server";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers});
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return json({error:"คำขอไม่ถูกต้อง"},403);
 const ctx=await getTestOwner();if(!ctx)return json({error:"ไม่มีสิทธิ์ใช้งาน"},403);
 const svc=testServer();if(!svc)return json({error:"ระบบทะเบียนลูกค้ายังไม่พร้อม"},503);
 let body;try{body=await req.json();}catch{return json({error:"คำขอไม่ถูกต้อง"},400);}
 if(!body||typeof body!=="object")return json({error:"คำขอไม่ถูกต้อง"},400);
 if(body.mode==="preview"){
  const turn=body.assistantTurn,uuid=/^[a-f0-9-]{36}$/i;
  if(turn!==undefined&&(!turn||typeof turn.requestId!=="string"||!uuid.test(turn.requestId)||typeof turn.conversationId!=="string"||!uuid.test(turn.conversationId)||typeof turn.message!=="string"||turn.message.length>8000||!Array.isArray(turn.fileNames)||turn.fileNames.length>10||turn.fileNames.some((n:unknown)=>typeof n!=="string"||n.length>200)))return json({error:"ข้อมูลบทสนทนาไม่ถูกต้อง"},400);
  if(turn&&turn.conversationId!==await activeConversation(ctx.owner,ctx.owner))return json({error:"บทสนทนาเปลี่ยนแล้ว กรุณาเริ่มนำเข้าใหม่"},409);
  let candidates;try{candidates=validateCustomers(body.rows);}catch(e){return json({error:e instanceof Error?e.message:"ข้อมูลไม่ถูกต้อง"},400);}
  let rows;try{rows=await readCustomerImportPreview(ctx.db,ctx.owner,candidates);}catch(e){return json({error:e instanceof Error?e.message:"ตรวจข้อมูลซ้ำไม่สำเร็จ"},503);}
  const cleanup=await svc.from("synapse_test_customer_imports").delete().eq("owner_id",ctx.owner).lt("expires_at",new Date().toISOString());
  if(cleanup.error)return json({error:"เตรียมรายการตรวจสอบไม่สำเร็จ"},503);
  const {data,error}=await svc.from("synapse_test_customer_imports").insert({owner_id:ctx.owner,rows}).select("id").single();
  if(error)return json({error:"เตรียมรายการตรวจสอบไม่สำเร็จ"},503);
  const reply="ตรวจรายชื่อแล้ว พบลูกค้าใหม่ "+rows.filter(r=>r.status==="new").length+" ราย และรายการที่ซ้ำหรือต้องตรวจสอบ "+rows.filter(r=>r.status!=="new").length+" ราย กรุณาเลือกรายการใหม่ที่ต้องการเพิ่มค่ะ";
  let historySaved:boolean|undefined;
  if(turn){const logged=await svc.from("owner_assistant_messages").insert([{owner_id:ctx.owner,actor_id:ctx.owner,conversation_id:turn.conversationId,request_id:turn.requestId,role:"user",body:turn.message.trim(),file_names:turn.fileNames},{owner_id:ctx.owner,actor_id:ctx.owner,conversation_id:turn.conversationId,request_id:turn.requestId,role:"assistant",body:reply}]);historySaved=!logged.error;}
  return json({previewId:data.id,rows,reply,historySaved});
 }
 if(body.mode==="confirm"){
  const {previewId,indices,confirmed}=body;
  if(confirmed!==true||typeof previewId!=="string"||!/^[a-f0-9-]{36}$/i.test(previewId)||!Array.isArray(indices)||indices.length<1||indices.length>100||!indices.every((n:unknown)=>Number.isInteger(n)&&(n as number)>=0&&(n as number)<100)||new Set(indices).size!==indices.length)return json({error:"กรุณายืนยันรายการใหม่ที่ต้องการบันทึก"},400);
  const {data,error}=await svc.rpc("crm_confirm_customer_import",{p_owner:ctx.owner,p_preview:previewId,p_indices:indices});
  if(error)return json({error:"รายการหมดอายุหรือข้อมูลเปลี่ยน กรุณาตรวจสอบซ้ำก่อนบันทึก"},409);
  const source=body.sourceRequestId,receiptSaved=typeof source==="string"&&/^[a-f0-9-]{36}$/i.test(source)?await recordAssistantReceipt(svc,ctx.owner,source,"บันทึกแล้ว: เพิ่มลูกค้า "+indices.length+" ราย"):undefined;
  return json({customers:data,receiptSaved});
 }
 return json({error:"คำขอไม่ถูกต้อง"},400);
}
