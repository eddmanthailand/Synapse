import type {SupabaseClient} from "@supabase/supabase-js";
import {resolveTestDestination} from "@/lib/line/test-account";
export type QuoteChannel="web"|"line";
export type OpenQuote={source_id:string;body:string;requested_at:string;status:"pending"|"resolved"|"cancelled"|"unknown"};
/** A price question is not automatically a request for manual quotation. */
export const explicitQuoteRequest=(body:string)=>/ขอประเมินราคาจากแค็ตตาล็อกสินค้า|ขอ(?:ทำ|ออก|รับ)?ใบเสนอราคา|ขอ(?:ให้)?เจ้าของร้าน(?:ช่วย)?(?:ประเมิน|ตรวจ|เสนอ)ราคา|ขอราคา(?:เป็นทางการ|จริง)|request (?:a )?quotation/i.test(body);
export function quoteContext(requests:OpenQuote[]){
 const open=requests.filter(q=>q.status==="pending"||q.status==="unknown");
 return open.slice(0,12).map((q,i)=>({reference:"#"+q.source_id.slice(-8),status:q.status,request:q.body.slice(0,i<3?600:120),at:q.requested_at,totalPending:open.filter(r=>r.status==="pending").length,detailsTruncated:q.body.length>(i<3?600:120)||open.length>12}));
}
export async function recordQuoteRequest(db:SupabaseClient,owner:string,channel:QuoteChannel,conversation:string,sourceId:string,body:string,at?:string){
 if(!explicitQuoteRequest(body))return false;
 const result=await db.from("chat_test_quote_requests").upsert({owner_id:owner,channel,conversation_key:conversation,source_id:sourceId,body:body.slice(0,10000),...(at?{requested_at:at}:{})},{onConflict:"owner_id,channel,conversation_key,source_id",ignoreDuplicates:true});
 return !result.error;
}
export async function readOpenQuotes(db:SupabaseClient,owner:string,channel:QuoteChannel,conversation:string):Promise<{ready:boolean;requests:OpenQuote[]}>{
 const pending:OpenQuote[]=[];
 let queryError=false;
 // No arbitrary ten-request limit: read all active records in stable bounded pages.
 for(let offset=0;;offset+=100){
  const page=await db.from("chat_test_quote_requests").select("source_id,body,requested_at,status").eq("owner_id",owner).eq("channel",channel).eq("conversation_key",conversation).eq("status","pending").order("requested_at",{ascending:false}).order("source_id",{ascending:false}).range(offset,offset+99);
  if(page.error){queryError=true;break;}
  pending.push(...(page.data??[]));if((page.data??[]).length<100)break;
 }
 const result={error:queryError};
 // Pre-migration history is evidence of a request but cannot prove that it is still pending.
 const destination=channel==="line"?await resolveTestDestination():null;
 if(channel==="line"&&!destination)return {ready:!result.error,requests:pending};
 const query=channel==="web"?db.from("web_chat_messages").select("id,body,created_at").eq("owner_id",owner).eq("customer_id",conversation).eq("author","customer").ilike("body","%ขอ%ราคา%").order("created_at",{ascending:false}):db.from("line_test_inbox").select("line_message_id,body,occurred_at").eq("owner_id",owner).eq("line_user_id",conversation).eq("destination",destination!).eq("message_type","text").ilike("body","%ขอ%ราคา%").order("occurred_at",{ascending:false});
 const old=await query.limit(30);
 const rows=(old.data??[]) as unknown as {id?:string;line_message_id?:string;body?:string;created_at?:string;occurred_at?:string}[];
 const historical:OpenQuote[]=rows.filter(m=>m.body&&explicitQuoteRequest(m.body)).map(m=>({source_id:m.id??m.line_message_id!,body:m.body!,requested_at:m.created_at??m.occurred_at!,status:"unknown"}));
 const known=new Set(pending.map(q=>q.source_id));
 if(!result.error&&historical.length){const tracked=await db.from("chat_test_quote_requests").select("source_id").eq("owner_id",owner).eq("channel",channel).eq("conversation_key",conversation).in("source_id",historical.map(q=>q.source_id));if(tracked.error)return {ready:false,requests:pending};for(const row of tracked.data??[])known.add(row.source_id)}
 return {ready:!result.error,requests:[...pending,...historical.filter(q=>!known.has(q.source_id)).slice(0,3)]};
}
export const quotePolicy="pendingQuotes เป็นรายการขอประเมินราคาจากประวัติที่เก็บแยกจากสวิตช์ AI: totalPending คือจำนวนคำขอที่ค้างจริงทั้งหมด, reference แยกคำขอคนละใบ; detailsTruncated หมายถึงรายละเอียดอาจไม่ครบ ให้ถามว่าหมายถึงใบไหนเมื่อไม่ชัดเจน ห้ามอนุมานว่าใบอื่นไม่ค้าง: ถ้า status=pending ให้จำว่าลูกค้ายังรอเจ้าของร้านยืนยันราคา ตอบคำถามอื่นได้ แต่ห้ามบอกว่าราคาได้รับอนุมัติหรือคำขอจบแล้ว หลีกเลี่ยงให้ลูกค้าต้องทวนข้อมูลที่มีแล้ว หากคำขอมีรายละเอียดเหมือนเดิมหรือมีการแก้จำนวน ให้ถามว่าแก้คำขอเดิมหรือเริ่มงานใหม่เมื่อไม่ชัด ห้ามรวม ยกเลิก หรือเขียนทับคำขอเอง หาก status=unknown บอกเพียงว่าเคยมีคำขอนี้ และยังยืนยันสถานะปัจจุบันไม่ได้ ไม่เดาว่ายังค้างหรือจบแล้ว";

export async function changeQuoteState(db:SupabaseClient,owner:string,channel:QuoteChannel,conversation:string,sourceId:string,expected:"unknown"|"pending",status:"pending"|"resolved"|"cancelled"){
 const current=await readOpenQuotes(db,owner,channel,conversation);
 const request=current.requests.find(q=>q.source_id===sourceId&&q.status===expected);
 if(!current.ready||!request||expected===status)throw Error("สถานะคำขอเปลี่ยนแล้ว กรุณาตรวจใหม่");
 const closed_at=status==="pending"?null:new Date().toISOString();
 const mutation=expected==="unknown"?await db.from("chat_test_quote_requests").insert({owner_id:owner,channel,conversation_key:conversation,source_id:sourceId,body:request.body,requested_at:request.requested_at,status,closed_at}).select("status").maybeSingle():await db.from("chat_test_quote_requests").update({status,closed_at}).eq("owner_id",owner).eq("channel",channel).eq("conversation_key",conversation).eq("source_id",sourceId).eq("status",expected).select("status").maybeSingle();
 if(mutation.error||mutation.data?.status!==status)throw Error("บันทึกสถานะคำขอไม่สำเร็จ");
 return {ok:true,status};
}

export async function readQuoteHistory(db:SupabaseClient,owner:string,channel:QuoteChannel,conversation:string):Promise<OpenQuote[]>{
 const r=await db.from("chat_test_quote_requests").select("source_id,body,requested_at,status").eq("owner_id",owner).eq("channel",channel).eq("conversation_key",conversation).in("status",["resolved","cancelled"]).order("requested_at",{ascending:false}).limit(50);
 return r.error?[]:r.data??[];
}
