import type {SupabaseClient} from "@supabase/supabase-js";
/** Only a verified accepted outbound message can create a receipt. Manual sends have no linked assistant turn. */
export async function recordAssistantReceipt(db:SupabaseClient,owner:string,requestId:string,body:string){
 const original=await db.from("owner_assistant_messages").select("request_id,actor_id,conversation_id").eq("owner_id",owner).eq("actor_id",owner).eq("request_id",requestId).eq("role","assistant").maybeSingle();
 if(original.error)return false;if(!original.data)return true;
 const prior=await db.from("owner_assistant_messages").select("request_id").eq("owner_id",owner).eq("request_id",requestId).eq("role","notice").maybeSingle();
 if(prior.error)return false;if(prior.data)return true;
 const saved=await db.from("owner_assistant_messages").insert({owner_id:owner,actor_id:original.data.actor_id,conversation_id:original.data.conversation_id,request_id:requestId,role:"notice",body});
 return !saved.error||saved.error.code==="23505";
}

export const recordAssistantDelivery=(db:SupabaseClient,owner:string,requestId:string,channel:"web"|"line")=>recordAssistantReceipt(db,owner,requestId,channel==="web"?"ส่ง Web Chat แล้ว":"LINE รับคำขอแล้ว");
