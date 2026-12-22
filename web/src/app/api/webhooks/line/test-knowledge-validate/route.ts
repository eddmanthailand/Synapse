import {createHash} from "node:crypto";
import {catalogServer} from "@/lib/catalog/public-test";
import {resolveTestDestination} from "@/lib/line/test-account";
import {aiRequestId,publicContext,parseUsage} from "@/lib/ai/test-reply";
import {customerKnowledgePolicy,researchPromptSuffix} from "@/lib/ai/knowledge-policy";
import {runPublicKnowledgeResearch} from "@/lib/ai/public-research";
export const dynamic="force-dynamic";
/** One-use first-owner policy check. Calls the actual metered AI on public questions
 * only; does not send LINE, does not change room control, and grants no credits. */
export async function POST(request:Request){
 const token=request.headers.get("x-synapse-test-run")??"";
 if(!/^[0-9a-f]{64}$/.test(token))return new Response("Forbidden",{status:403});
 const db=catalogServer(),owner=process.env.SYNAPSE_LINE_TEST_OWNER_ID,destination=await resolveTestDestination(),apiKey=process.env.OPENROUTER_API_KEY;
 if(!db||!owner||!destination||!apiKey)return new Response("Unavailable",{status:503});
 const now=new Date().toISOString(),hash=createHash("sha256").update(token).digest("hex");
 const {data:job,error}=await db.from("line_test_ai_run").update({claimed_at:now}).eq("token_hash",hash).eq("owner_id",owner).eq("destination",destination).is("claimed_at",null).gt("expires_at",now).select("line_message_id").maybeSingle();
 if(error||!job)return new Response("Forbidden",{status:403});
 const [settings,rule,profile,catalog]=await Promise.all([
  db.from("platform_ai_model_settings").select("model_id,markup_multiplier").eq("profile","owner_ai_admin").single(),
  db.from("ai_credit_test_rules").select("enabled,thb_per_usd").eq("feature","chat_reply").maybeSingle(),
  db.from("business_form_template_sandbox").select("data").eq("owner_id",owner).eq("template_id","make-to-order").maybeSingle(),
  db.from("business_catalog_template_sandbox").select("data").eq("owner_id",owner).eq("template_id","make-to-order").maybeSingle()
 ]);
 if(!settings.data?.model_id||!rule.data?.enabled||profile.error||catalog.error)return Response.json({error:"configuration"},{status:503});
 const model=settings.data.model_id,rate=Number(rule.data.thb_per_usd),multiplier=Number(settings.data.markup_multiplier);
 if(!Number.isFinite(rate)||!Number.isFinite(multiplier)||rate<=0||multiplier<=0)return Response.json({error:"rule"},{status:503});
 const updated=await db.from("ai_credit_test_rules").update({multiplier,updated_at:now}).eq("feature","chat_reply").eq("enabled",true);
 if(updated.error)return Response.json({error:"rule"},{status:503});
 const question="ผ้าแคนวาสกับผ้าเคลือบ PVC ต่างกันอย่างไร เหมาะกับการใช้งานแบบไหน";
 const prompt=customerKnowledgePolicy+"\n"+researchPromptSuffix;
 const user=JSON.stringify({latest:question,mustHandoff:false,richCatalogAvailable:false,catalog:publicContext(profile.data?.data??{},catalog.data?.data,question),history:[]});
 const requestId=aiRequestId(owner,destination,job.line_message_id+":knowledge-general-test-v1");
 const reserve=Math.ceil((Buffer.byteLength(prompt+user,"utf8")+1024+384*2)*rate*multiplier);
 if(reserve<=0||reserve>10_000_000)return Response.json({error:"cap"},{status:503});
 const reservation=await db.rpc("reserve_ai_credit_test",{p_owner:owner,p_request:requestId,p_feature:"chat_reply",p_model:model,p_max_microthb:reserve});
 if(reservation.error||reservation.data!=="reserved")return Response.json({error:"reserve",status:reservation.data},{status:409});
 const settle=async(usage:ReturnType<typeof parseUsage>)=>db.rpc("settle_ai_credit_test",{p_owner:owner,p_request:requestId,p_generation:usage?.generation??null,p_provider:usage?.provider??null,p_input:usage?.input??null,p_output:usage?.output??null,p_cached:usage?.cached??null,p_cost:usage?.cost??null,p_confirmed_no_charge:false});
 let result:unknown;
 try{
  const r=await fetch("https://openrouter.ai/api/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model,messages:[{role:"system",content:prompt},{role:"user",content:user}],max_tokens:384,response_format:{type:"json_object"},plugins:[{id:"web",enabled:false}],provider:{allow_fallbacks:false,require_parameters:true,max_price:{prompt:1,completion:2}}}),signal:AbortSignal.timeout(15000)});
  if(!r.ok){await settle(null);return Response.json({error:"provider",status:r.status},{status:503});} result=await r.json();
 }catch{await settle(null);return Response.json({error:"provider_unknown"},{status:503});}
 const usage=parseUsage(result);
 if(!usage||usage.model!==model){await settle(null);return Response.json({error:"usage_unknown"},{status:503});}
 const settled=await settle(usage);
 if(settled.error||settled.data!=="settled")return Response.json({error:"settle"},{status:503});
 let answer:{reply?:unknown;handoff?:unknown;knowledgeScope?:unknown;research?:unknown};
 try{answer=JSON.parse((result as {choices:{message:{content:string}}[]}).choices[0].message.content);}catch{return Response.json({error:"invalid_reply"},{status:503});}
 const research=await runPublicKnowledgeResearch({db,owner,requestId:aiRequestId(owner,destination,job.line_message_id+":knowledge-research-test-v1"),model,apiKey,rate,multiplier,topic:{subjects:["canvas","pvc"],aspect:"water_resistance"}});
 return Response.json({general:{handoff:answer.handoff,scope:answer.knowledgeScope,researchRequested:answer.research!==null&&answer.research!==undefined,reply:typeof answer.reply==="string"?answer.reply.slice(0,900):null},research},{headers:{"Cache-Control":"no-store"}});
}
