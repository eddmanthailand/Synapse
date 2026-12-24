import {createHash} from "node:crypto";
import type {SupabaseClient} from "@supabase/supabase-js";
import {estimateOwnerReserve,OWNER_ASSISTANT_MAX_MICROTHB,defaultOwnerPriceCaps,type OwnerPriceCaps} from "@/lib/owner-assistant-budget";
import {parseUsage} from "@/lib/ai/usage";
export type StageName="planner"|"reviewer"|"repair"|"reviewerRetry"|"productionRead"|"productionReadRetry"|"productionEdit"|"publicCustomerDraft";
export function stageRequestId(requestId:string,stage:StageName){const h=createHash("sha256").update(requestId+":"+stage).digest("hex");return h.slice(0,8)+"-"+h.slice(8,12)+"-4"+h.slice(13,16)+"-a"+h.slice(17,20)+"-"+h.slice(20,32);}
/** Each paid stage is separately reserved and settled against actual usage. A replay cannot charge a stage twice. */
export async function runOwnerStage({db,owner,parentId,stage,model,apiKey,system,input,rate,multiplier,maxTokens=500,caps=defaultOwnerPriceCaps,images=[]}:{db:SupabaseClient;owner:string;parentId:string;stage:StageName;model:string;apiKey:string;system:string;input:string;rate:number;multiplier:number;maxTokens?:number;caps?:OwnerPriceCaps;images?:{type:"image_url";image_url:{url:string;detail:"low"|"high"}}[]}):Promise<{ok:true;value:unknown}|{ok:false;reason:string}> {
 const requestId=stageRequestId(parentId,stage),reserve=estimateOwnerReserve(system,input,maxTokens,rate,multiplier,images.length,caps);
 if(!Number.isFinite(reserve)||reserve<=0||reserve>OWNER_ASSISTANT_MAX_MICROTHB)return {ok:false,reason:"budget"};
 const held=await db.rpc("reserve_ai_credit_test",{p_owner:owner,p_request:requestId,p_feature:"owner_assistant",p_model:model,p_max_microthb:reserve});
 if(held.error||held.data!=="reserved")return {ok:false,reason:held.error?"ledger":String(held.data)};
 const settle=(usage:ReturnType<typeof parseUsage>)=>db.rpc("settle_ai_credit_test",{p_owner:owner,p_request:requestId,p_generation:usage?.generation??null,p_provider:usage?.provider??null,p_input:usage?.input??null,p_output:usage?.output??null,p_cached:usage?.cached??null,p_cost:usage?.cost??null,p_confirmed_no_charge:false});
 let raw;try{const res=await fetch("https://openrouter.ai/api/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model,messages:[{role:"system",content:system},{role:"user",content:images.length?[{type:"text",text:input},...images]:input}],max_tokens:maxTokens,response_format:{type:"json_object"},plugins:[{id:"web",enabled:false}],provider:{allow_fallbacks:false,require_parameters:true,max_price:caps}}),signal:AbortSignal.timeout(25000)});if(!res.ok){await settle(null);return {ok:false,reason:"provider"};}raw=await res.json();}catch{await settle(null);return {ok:false,reason:"provider"};}
 const usage=parseUsage(raw);if(!usage||usage.model!==model){await settle(null);return {ok:false,reason:"usage"};}
 const settled=await settle(usage);if(settled.error||settled.data!=="settled")return {ok:false,reason:"ledger"};
 try{return {ok:true,value:JSON.parse(raw.choices[0].message.content)}}catch{return {ok:false,reason:raw.choices?.[0]?.finish_reason==="length"?"length":"format"};}
}
