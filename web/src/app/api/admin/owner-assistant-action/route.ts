import {recordAssistantReceipt} from "@/lib/owner-assistant-delivery";
import {ownerOperationLabel,parseOwnerOperation} from "@/lib/owner-operation";
import {getTestOwner} from "@/lib/line/test-owner";
import {testServer} from "@/lib/ai/test-server";
import {propose} from "@/lib/owner-assistant-actions";
import {snapshot} from "@/lib/owner-action-server";
import {PUT as saveProfile} from "../business-sandbox/route";
import {PUT as saveCatalog,PATCH as savePresentation} from "../business-catalog/route";
import {executeOwnerOperation} from "@/lib/owner-operation-server";
import type {Catalog} from "@/lib/business-catalog";
export const dynamic="force-dynamic";
const error=(message:string,status=400)=>Response.json({error:message},{status});
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return error("ไม่มีสิทธิ์",403);
 const ctx=await getTestOwner();if(!ctx)return error("ไม่มีสิทธิ์",403);
 let body;try{const raw=await request.text();if(raw.length>150000)return error("คำขอใหญ่เกินกำหนด",413);body=JSON.parse(raw);}catch{return error("คำขอไม่ถูกต้อง");}
 if(body?.confirmed!==true||!(body.version===null||typeof body.version==="string"))return error("กรุณายืนยัน");
 try{
  if(body.action?.kind==="operation"){const result=await executeOwnerOperation(ctx,request,body.action,body.version);if(!result.ok)return result;const db=testServer(),source=body.sourceRequestId;if(db&&typeof source==="string"&&/^[0-9a-f-]{36}$/i.test(source)){const receiptSaved=await recordAssistantReceipt(db,ctx.owner,source,"บันทึกแล้ว: "+ownerOperationLabel(parseOwnerOperation(body.action.patch)));return Response.json({ok:true,receiptSaved});}return result;}
  const current=await snapshot(ctx.db,ctx.owner),{proposal,next}=propose(current,body.action);
  if(proposal.version!==body.version)return error("ข้อมูลเปลี่ยนแล้ว กรุณาตรวจใหม่",409);
  const headers={"Content-Type":"application/json",Origin:new URL(request.url).origin};
  const isProfile=proposal.area==="profile",isPresentation=body.action.kind==="presentation"||body.action.kind==="catalog_media"&&body.action.target==="hero";
  const path=isProfile?"business-sandbox":"business-catalog",method=isPresentation?"PATCH":"PUT";
  const payload=isPresentation?{settings:(next as Catalog).presentation,expectedUpdatedAt:proposal.version}:{...next,expectedUpdatedAt:proposal.version,...(body.action.kind==="remove_logo"?{remove_logo:true}:{})};
  const internal=new Request(new URL("/api/admin/"+path+"?template=make-to-order",request.url),{method,headers,body:JSON.stringify(payload)});
  const response=await (isProfile?saveProfile:isPresentation?savePresentation:saveCatalog)(internal);
  if(!response.ok)return response;
  const saved=await response.json(),actual=await snapshot(ctx.db,ctx.owner);
  if(actual[proposal.area].updated_at!==saved.updatedAt)return error("บันทึกแล้วแต่ข้อมูลเปลี่ยนระหว่างตรวจสอบ กรุณาโหลดใหม่",409);
  const db=testServer();if(db){
   const source=typeof body.sourceRequestId==="string"&&/^[0-9a-f-]{36}$/i.test(body.sourceRequestId)?await db.from("owner_assistant_messages").select("request_id,conversation_id,actor_id").eq("owner_id",ctx.owner).eq("actor_id",ctx.owner).eq("role","assistant").eq("request_id",body.sourceRequestId).maybeSingle():null;
   const original=source?.data;
   await db.from("owner_assistant_messages").insert({owner_id:ctx.owner,request_id:original?.request_id??crypto.randomUUID(),...(original?{actor_id:original.actor_id,conversation_id:original.conversation_id}:{}),role:"notice",body:"บันทึกแล้ว: "+proposal.title+" · "+proposal.changes.map(c=>c.label).join(", ").slice(0,500)});
  }
  return Response.json({...saved,ok:true});
 }catch(e){return error(e instanceof Error?e.message:"บันทึกไม่สำเร็จ");}
}
