import {createHash} from "node:crypto";
import {publishedTestCatalog} from "@/lib/catalog/public-test";
import {resolveTestDestination} from "./test-account";
import {buildCatalogFlex,type LineOutboundMessage} from "./catalog-flex";
import {aiRequestId} from "@/lib/ai/test-reply";
import {sendTestPushMessages} from "./push";
/** Explicit one-time first-owner test only; no extra AI call or credit debit. */
export async function runCatalogFollowup(owner:string,destination:string,messageId:string){
 const ctx=await publishedTestCatalog(),token=process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN;
 if(!ctx||ctx.owner!==owner||!token||destination!==await resolveTestDestination())return "not_configured";
 const {data:incoming,error}=await ctx.db.from("line_test_inbox").select("line_user_id,body,message_type").eq("owner_id",owner).eq("destination",destination).eq("line_message_id",messageId).maybeSingle();
 if(error||incoming?.message_type!=="text"||!incoming.body||!/รูป|ภาพ|แค็ตตาล็อก/.test(incoming.body))return "not_found";
 const {data:previous}=await ctx.db.from("line_test_outbox").select("status").eq("owner_id",owner).eq("destination",destination).eq("request_id",aiRequestId(owner,destination,messageId)).eq("line_user_id",incoming.line_user_id).eq("author","ai").maybeSingle();
 if(previous?.status!=="accepted")return "not_found";
 const {data:thumbs, error:thumbError}=await ctx.db.from("line_test_catalog_thumbnail").select("asset_id").eq("owner_id",owner);
 if(thumbError)return "thumbnail_error";
 const card=buildCatalogFlex(ctx.catalog,new Set((thumbs??[]).map(t=>t.asset_id)),incoming.body);
 if(!card)return "no_catalog";
 const reply="ส่งตัวอย่างสินค้าของร้านให้เลือกดูนะคะ เลื่อนดูรูปแต่ละแบบได้เลย กดปุ่มเพื่อเลือกไซซ์ วัสดุ และรายละเอียดที่ต้องการค่ะ";
 const messages:LineOutboundMessage[]=[{type:"text",text:reply},card];
 // Validate the actual Flex payload with LINE before sending the single test message.
 try{
  const validation=await fetch("https://api.line.me/v2/bot/message/validate/push",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({messages}),signal:AbortSignal.timeout(8000)});
  if(!validation.ok)return "validation_"+validation.status;
 }catch{return "validation_unknown";}
 const h=createHash("sha256").update(JSON.stringify(["line-test-catalog-followup",owner,destination,messageId])).digest("hex");
 const requestId=h.slice(0,8)+"-"+h.slice(8,12)+"-4"+h.slice(13,16)+"-8"+h.slice(17,20)+"-"+h.slice(20,32);
 const inserted=await ctx.db.from("line_test_outbox").insert({owner_id:owner,destination,line_user_id:incoming.line_user_id,request_id:requestId,body:reply,author:"ai",message_payload:messages});
 if(inserted.error)return "duplicate_or_error";
 const sent=await sendTestPushMessages(requestId,incoming.line_user_id,messages,token);
 const saved=await ctx.db.from("line_test_outbox").update({status:sent.status,line_request_id:sent.lineRequestId,line_message_id:sent.lineMessageId,updated_at:new Date().toISOString()}).eq("owner_id",owner).eq("destination",destination).eq("request_id",requestId);
 if(saved.error)return "delivery_unknown";
 if(sent.status==="accepted"){
  await ctx.db.from("line_test_ai_control").update({enabled:true,waiting:false,human_until:null,updated_at:new Date().toISOString()}).eq("owner_id",owner).eq("destination",destination).eq("line_user_id",incoming.line_user_id);
 }
 return sent.status;
}
