import {customerJobStatusIntent,readCustomerJobStatus,customerJobStatusReply} from "@/lib/customer-job-lookup";
import {shopResponsePolicy} from "@/lib/ai/shop-response-settings";
import { createHash } from "node:crypto";
import {testServer} from "@/lib/ai/test-server";
export {testServer} from "@/lib/ai/test-server";
import {recordOwnerNotice} from "@/lib/owner-assistant-notifications";
import { resolveTestDestination } from "@/lib/line/test-account";
import { readOpenQuotes,quoteContext,quotePolicy } from "@/lib/chat-quote-requests";
import { markLineRead } from "@/lib/line/read-receipt";
import { sendTestPushMessages,sendTestReplyMessages } from "@/lib/line/push";
import { projectCustomerCatalog } from "@/lib/customer-catalog";
import {buildCatalogFlex,catalogFlexIntro,explicitlyAllProducts,selectCatalogProducts,wantsCatalog,type LineOutboundMessage} from "@/lib/line/catalog-flex";
import {publishedTestCatalog} from "@/lib/catalog/public-test";
import { validateCatalog, type Catalog,materialDisplayName, shippingPolicyLabels } from "@/lib/business-catalog";
import {activeAvailability,type AvailabilityOverride} from "@/lib/business-availability";
import {businessContext} from "@/lib/ai/business-context";
import {customerKnowledgePolicy,researchPromptSuffix,requiresQuote,explicitlyRequestsHuman,labelGeneralReply,makePublicResearchQuery} from "@/lib/ai/knowledge-policy";

export function aiRequestId(owner:string,destination:string,messageId:string) {
  const h=createHash("sha256").update(JSON.stringify(["line-test-ai",owner,destination,messageId])).digest("hex");
  return h.slice(0,8)+"-"+h.slice(8,12)+"-4"+h.slice(13,16)+"-8"+h.slice(17,20)+"-"+h.slice(20,32);
}
export function publicContext(profile:Record<string,string>,catalog:unknown,query="",override?:AvailabilityOverride|null) {
  const invalid=validateCatalog(catalog);
  const business=businessContext(profile,query,new Date(),invalid?undefined:(catalog as Catalog).salesPolicy?.paymentTerms,override);
  if(invalid)return JSON.stringify({business,products:[],materialLibrary:[],decorationLibrary:[]});
  const raw=catalog as Catalog;
  const projection=projectCustomerCatalog(raw);
  const normalized=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/\s+/g,"");
  const q=normalized(query);
  const rank=(values:string[])=>Math.max(0,...values.map(s=>{const v=normalized(s);return v.length>=3&&q.includes(v)?v.length:0;}));
  const sortedMaterials=raw.materials.filter(m=>m.enabled).map(m=>{
    const name=materialDisplayName(raw,m),family=raw.materialFamilies?.find(f=>f.id===m.familyId);
    return {score:rank([name,m.name,family?.name??"",m.category,m.spec]),value:{name,spec:m.spec.slice(0,250),colors:m.colors.slice(0,12)}};
  }).sort((a,b)=>b.score-a.score);
  const sortedDecorations=(raw.decorations??[]).filter(d=>d.enabled).map(d=>({score:rank([d.name,d.code,d.description]),value:{name:d.name,description:d.description.slice(0,250),specs:d.rules.slice(0,5).map(r=>({label:r.label,colors:r.colors,maxWidth:r.maxWidth,maxHeight:r.maxHeight}))}})).sort((a,b)=>b.score-a.score);
  const shippingById=new Map(raw.products.map(p=>[p.id,p.shippingPolicy]));
  const sortedProducts=projection.products.map(p=>({score:rank([p.name,p.code,...p.materials.map(m=>m.familyName)]),value:{id:p.id,code:p.code,name:p.name,description:p.description.slice(0,110),shipping:shippingById.get(p.id)?shippingPolicyLabels[shippingById.get(p.id)!]:undefined,sizes:p.sizes.map(s=>s.label),materials:p.materials.map(m=>({label:m.label,colors:m.colors.map(c=>c.name)})),decoration:p.decorations.map(d=>d.name)}})).sort((a,b)=>b.score-a.score);
  // Public answers receive actual material specs and decoration descriptions. Costs/markup,
  // private records, hidden variants, raw image paths and internal notes are excluded.
  const result={business,productCount:projection.products.length,productIndex:[] as {id:string;code:string;name:string}[],products:[] as typeof sortedProducts[number]["value"][],materialLibrary:[] as typeof sortedMaterials[number]["value"][],decorationLibrary:[] as typeof sortedDecorations[number]["value"][]};
  const budget=6800,indexBudget=Math.min(budget,Buffer.byteLength(JSON.stringify(result),"utf8")+1600);
  // Preserve a lightweight identity index before rich per-product details consume the budget.
  // Keep the actual count even when a large catalog cannot fit all names.
  for(const p of sortedProducts){
    const {id,code,name}=p.value;
    result.productIndex.push({id,code,name});
    if(Buffer.byteLength(JSON.stringify(result),"utf8")>indexBudget){result.productIndex.pop();break;}
  }
  // Ensure relevant descriptions survive a large catalog. Give each class a bounded opportunity.
  for(let i=0;i<Math.max(sortedMaterials.length,sortedDecorations.length,sortedProducts.length)&&i<15;i++){
    const entries:[[typeof result.materialLibrary,typeof sortedMaterials[number]["value"]|undefined],[typeof result.decorationLibrary,typeof sortedDecorations[number]["value"]|undefined],[typeof result.products,typeof sortedProducts[number]["value"]|undefined]]=[
      [result.materialLibrary,sortedMaterials[i]?.value],[result.decorationLibrary,sortedDecorations[i]?.value],[result.products,sortedProducts[i]?.value]
    ];
    for(const [list,value] of entries){if(!value)continue;(list as unknown[]).push(value);if(Buffer.byteLength(JSON.stringify(result),"utf8")>budget)list.pop();}
  }
  return JSON.stringify(result);
}
export {parseUsage} from "@/lib/ai/usage";
import {parseUsage} from "@/lib/ai/usage";
import {runPublicKnowledgeResearch} from "@/lib/ai/public-research";
export async function runTestAi(owner:string,destination:string,messageId:string,manual=false,replyToken?:string,readToken?:string) {
  const startedAt=Date.now();
  const db=testServer(),apiKey=process.env.OPENROUTER_API_KEY,token=process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN;
  if(!db||!apiKey||!token||owner!==process.env.SYNAPSE_LINE_TEST_OWNER_ID||destination!==await resolveTestDestination())return "not_configured";
  const {data:inbound,error:inError}=await db.from("line_test_inbox").select("line_user_id,line_message_id,body,message_type,occurred_at").eq("owner_id",owner).eq("destination",destination).eq("line_message_id",messageId).maybeSingle();
  if(inError||!inbound||inbound.message_type!=="text"||!inbound.body)return "no_text";
  if(!manual&&!replyToken)return "no_reply_token";
  const userId=inbound.line_user_id;
  const controlQuery=()=>db.from("line_test_ai_control").select("enabled,waiting,human_until,updated_at").eq("owner_id",owner).eq("destination",destination).eq("line_user_id",userId).maybeSingle();
  const {data:control,error:controlErr}=await controlQuery();
  if(controlErr||(!manual&&(!control?.enabled||control.waiting||Date.parse(control.human_until??"")>Date.now())))return "human";
  const markWaiting=async()=>{
    const changed=await db.from("line_test_ai_control").update({waiting:true,updated_at:new Date().toISOString()}).eq("owner_id",owner).eq("destination",destination).eq("line_user_id",userId).select("line_user_id");
    if(!changed.error&&!changed.data?.length)await db.from("line_test_ai_control").upsert({owner_id:owner,destination,line_user_id:userId,enabled:false,waiting:true},{onConflict:"owner_id,destination,line_user_id",ignoreDuplicates:true});
  };
  const requestId=aiRequestId(owner,destination,messageId);
  const deliver=async(reply:string,messages:LineOutboundMessage[],needsHuman:boolean,researchReview=false)=>{
  const [current,latest]=await Promise.all([controlQuery(),db.from("line_test_inbox").select("line_message_id,message_type").eq("owner_id",owner).eq("destination",destination).eq("line_user_id",userId).order("occurred_at",{ascending:false}).limit(1).maybeSingle()]);
  if(current.error||latest.error||latest.data?.line_message_id!==messageId||latest.data?.message_type!=="text"||(!manual&&(!current.data?.enabled||current.data.waiting||Date.parse(current.data.human_until??"")>Date.now()||current.data.updated_at!==control?.updated_at)))return "superseded";
  // Store before LINE, never retry with a new UUID and never send if a row already exists.
  const inserted=await db.from("line_test_outbox").insert({owner_id:owner,destination,line_user_id:userId,request_id:requestId,body:reply,author:"ai",message_payload:messages.length>1?messages:null});
  if(inserted.error){await markWaiting();return "outbox_error";}
  const delivery=manual?await sendTestPushMessages(requestId,userId,messages,token):await sendTestReplyMessages(replyToken!,messages,token);
  if(delivery.status==="accepted"&&readToken&&await markLineRead(readToken,token)){await db.from("line_test_read_tokens").update({read_token:null,marked_at:new Date().toISOString()}).eq("owner_id",owner).eq("destination",destination).eq("line_message_id",messageId)}
  const update=await db.from("line_test_outbox").update({status:delivery.status,line_request_id:delivery.lineRequestId,line_message_id:delivery.lineMessageId,updated_at:new Date().toISOString()}).eq("owner_id",owner).eq("destination",destination).eq("request_id",requestId);
  if(needsHuman||researchReview||delivery.status!=="accepted"||update.error)await markWaiting();
  if(needsHuman)await recordOwnerNotice(owner,requestId,"มีลูกค้าต้องการให้แอดมินช่วยตรวจสอบรายละเอียดหรือตอบราคา กรุณาเปิด Chat เพื่อดูบริบทจริงค่ะ"+(delivery.status!=="accepted"||update.error?" (ยังยืนยันการส่งข้อความตอบลูกค้าไม่ได้)":"") ,"/admin/customer-chat-preview",true);
  return update.error?"delivery_unknown":delivery.status;
  };
  const statusQuery=!explicitlyRequestsHuman(inbound.body)?customerJobStatusIntent(inbound.body):null;
  if(statusQuery){
    const lastOwnerReply=await db.from("line_test_outbox").select("created_at").eq("owner_id",owner).eq("destination",destination).eq("line_user_id",userId).eq("author","owner").eq("status","accepted").order("created_at",{ascending:false}).limit(1).maybeSingle();
    if(lastOwnerReply.error||(!manual&&lastOwnerReply.data&&lastOwnerReply.data.created_at>inbound.occurred_at))return "superseded";
    const status=await readCustomerJobStatus(db,owner,"line",userId,statusQuery);
    const reply=customerJobStatusReply(status);
    return deliver(reply,[{type:"text",text:reply}],false);
  }
  const [settings,rule,profile,catalog,inHistory,availability,outHistory,lastOwner]=await Promise.all([
    db.from("platform_ai_model_settings").select("model_id,markup_multiplier").eq("profile","owner_ai_admin").single(),
    db.from("ai_credit_test_rules").select("enabled,thb_per_usd").eq("feature","chat_reply").maybeSingle(),
    db.from("business_form_template_sandbox").select("data").eq("owner_id",owner).eq("template_id","make-to-order").maybeSingle(),
    db.from("business_catalog_template_sandbox").select("data").eq("owner_id",owner).eq("template_id","make-to-order").maybeSingle(),
    db.from("line_test_inbox").select("line_message_id,body,occurred_at,message_type").eq("owner_id",owner).eq("destination",destination).eq("line_user_id",userId).order("occurred_at",{ascending:false}).limit(12),
    db.from("business_availability_override").select("mode,until_at").eq("owner_id",owner).eq("template_id","make-to-order").maybeSingle(),
    db.from("line_test_outbox").select("body,created_at,author,status").eq("owner_id",owner).eq("destination",destination).eq("line_user_id",userId).eq("status","accepted").order("created_at",{ascending:false}).limit(12),
    db.from("line_test_outbox").select("body,created_at").eq("owner_id",owner).eq("destination",destination).eq("line_user_id",userId).eq("status","accepted").eq("author","owner").order("created_at",{ascending:false}).limit(1).maybeSingle(),
  ]);
  if([settings,rule,profile,catalog,inHistory,availability,outHistory,lastOwner].some(x=>x.error)||!rule.data?.enabled||!settings.data?.model_id)return "rule_disabled";
  const multiplier=Number(settings.data.markup_multiplier),rate=Number(rule.data.thb_per_usd);
  if(!Number.isFinite(multiplier)||multiplier<1||multiplier>1000||!Number.isFinite(rate)||rate<=0)return "rule_disabled";
  // Mirror the saved Super Admin multiplier for this capped first-owner test, not a separate selling price.
  const ruleWrite=await db.from("ai_credit_test_rules").update({multiplier,updated_at:new Date().toISOString()}).eq("feature","chat_reply").eq("enabled",true);
  if(ruleWrite.error)return "rule_disabled";
  if(!manual&&(inHistory.data?.[0]?.line_message_id!==messageId||outHistory.data?.some(m=>m.author==="owner"&&m.created_at>inbound.occurred_at)))return "superseded";

  const history=[...(inHistory.data??[]).filter(m=>m.message_type==="text"&&m.body).map(m=>({who:"ลูกค้า",text:m.body!.slice(0,500),at:m.occurred_at})),
    ...(outHistory.data??[]).map(m=>({who:m.author==="ai"?"AI":"แอดมิน",text:m.body.slice(0,500),at:m.created_at}))].sort((a,b)=>a.at.localeCompare(b.at)).slice(-8);
  const handoff=requiresQuote(inbound.body)||explicitlyRequestsHuman(inbound.body);
  let catalogSource:{catalog:NonNullable<Awaited<ReturnType<typeof publishedTestCatalog>>>["catalog"];legacyReady:Set<string>}|null=null;
  if(!handoff&&wantsCatalog(inbound.body)&&!/ขอแอดมิน|คุยกับคน|ติดต่อแอดมิน/.test(inbound.body)){
    const published=await publishedTestCatalog();
    if(published?.owner===owner){
      const {data:thumbnails}=await db.from("line_test_catalog_thumbnail").select("asset_id").eq("owner_id",owner);
      catalogSource={catalog:published.catalog,legacyReady:new Set((thumbnails??[]).map(t=>t.asset_id))};
    }
  }
  const quoteRequests=await readOpenQuotes(db,owner,"line",userId);
  const pendingQuotes=quoteContext(quoteRequests.requests);
  const prompt=customerKnowledgePolicy+shopResponsePolicy(profile.data?.data??{})+"\n"+researchPromptSuffix+(pendingQuotes.length?"\n"+quotePolicy:"");
  const input={latest:inbound.body.slice(0,1000),latestOwnerReply:lastOwner.data?{text:lastOwner.data.body.slice(0,900),at:lastOwner.data.created_at}:null,pendingQuotes,mustHandoff:handoff,richCatalogAvailable:!!catalogSource,catalog:publicContext(profile.data?.data??{},catalog.data?.data,inbound.body,activeAvailability(availability.data)),history:[...history]};
  while(input.history.length&&JSON.stringify(input).length>7000)input.history.shift();
  // Provider price cap is per million tokens; no tools, fallback, or media. Byte count bounds ordinary text token count.
  const maxTokens=1024,capPrompt=1,capCompletion=2;
  let user=JSON.stringify(input);const reservationSize=()=>Math.ceil((Buffer.byteLength(prompt+user,"utf8")+1024)*capPrompt*rate*multiplier+maxTokens*capCompletion*rate*multiplier);
  while(input.history.length&&reservationSize()>10_000_000){input.history.shift();user=JSON.stringify(input)}
  const reserve=reservationSize();
  if(reserve>10_000_000||reserve<=0)return "cap_exceeded";
  const reservation=await db.rpc("reserve_ai_credit_test",{p_owner:owner,p_request:requestId,p_feature:"chat_reply",p_model:settings.data.model_id,p_max_microthb:reserve});
  if(reservation.error||reservation.data!=="reserved"){if(reservation.data==="insufficient"||reservation.data==="review_required")await markWaiting();return reservation.data??"reserve_failed";}
  const settle=async (usage:ReturnType<typeof parseUsage>)=>await db.rpc("settle_ai_credit_test",{p_owner:owner,p_request:requestId,p_generation:usage?.generation??null,p_provider:usage?.provider??null,p_input:usage?.input??null,p_output:usage?.output??null,p_cached:usage?.cached??null,p_cost:usage?.cost??null,p_confirmed_no_charge:false});
  let result:unknown;
  try {
    const response=await fetch("https://openrouter.ai/api/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({
      model:settings.data.model_id,messages:[{role:"system",content:prompt},{role:"user",content:user}],max_tokens:maxTokens,
      response_format:{type:"json_object"},plugins:[{id:"web",enabled:false}],provider:{allow_fallbacks:false,require_parameters:true,max_price:{prompt:capPrompt,completion:capCompletion}}
    }),signal:AbortSignal.timeout(15000)});
    if(!response.ok){await settle(null);await markWaiting();return "provider_error_"+response.status;}
    result=await response.json();
  }catch{await settle(null);await markWaiting();return "provider_unknown";}
  const usage=parseUsage(result);
  // Model is fixed, don't silently bill a fallback.
  if(!usage||usage.model!==settings.data.model_id){await settle(null);await markWaiting();return "usage_unknown";}
  const settled=await settle(usage);
  if(settled.error||settled.data!=="settled"){await markWaiting();return "credit_review";}
  let answer:{reply?:unknown;handoff?:unknown;knowledgeScope?:unknown;research?:unknown;catalogMode?:unknown;catalogProductIds?:unknown};
  try{answer=JSON.parse((result as {choices:{message:{content:string}}[]}).choices[0].message.content);if(!answer||typeof answer!=="object"||Array.isArray(answer)||typeof answer.reply!=="string"||typeof answer.handoff!=="boolean")throw new Error("invalid reply");}
  catch{answer={reply:"",handoff:true,knowledgeScope:"shop",catalogMode:"none",research:null};}
  const showCatalog=answer.handoff!==true&&catalogSource&&(answer.catalogMode!=="none"||explicitlyAllProducts(inbound.body)||selectCatalogProducts(catalogSource.catalog,inbound.body).length>0||/ขอดู|มีรูป|ดูรูป|แค[็ตต]+ต?าล็อก|catalog/i.test(inbound.body));
  const flex=showCatalog&&catalogSource?buildCatalogFlex(catalogSource.catalog,catalogSource.legacyReady,inbound.body,{mode:answer.catalogMode,productIds:answer.catalogProductIds}):null;
  let reply=typeof answer.reply==="string"?labelGeneralReply(answer.reply,answer.knowledgeScope).slice(0,1800):"";
  if(answer.knowledgeScope==="general"||answer.knowledgeScope==="mixed")reply=reply.replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/gi,"$1").replace(/https?:\/\/\S+/gi,"").trim();
  let needsHuman=handoff||answer.handoff===true||/\d[\d,.]*\s*(?:บาท|฿|THB|USD|ดอลลาร์)|[฿$]\s*\d/i.test(reply);
  let researchReview=false;
  if(!needsHuman&&!flex&&(answer.knowledgeScope==="general"||answer.knowledgeScope==="mixed")&&answer.research!==null&&answer.research!==undefined){
    const query=makePublicResearchQuery(answer.research);
    // Research is a separately metered, bounded public-query call, never a raw webhook/history search.
    const checked=query&&Date.now()-startedAt<12000?await runPublicKnowledgeResearch({db,owner,requestId:aiRequestId(owner,destination,messageId+":public-research"),model:settings.data.model_id,apiKey,rate,multiplier,topic:answer.research}):{status:"unavailable" as const};
    if(checked.status==="verified"){
      reply=(answer.knowledgeScope==="mixed"&&reply?reply+"\n\n":"")+checked.reply;
    }else{
      reply=(answer.knowledgeScope==="mixed"&&reply?reply+"\n\n":"")+"รายละเอียดส่วนนี้ยังไม่มีแหล่งข้อมูลที่ตรวจสอบได้เพียงพอ จึงขอไม่ยืนยันนะคะ";
      if(checked.status==="review")researchReview=true;
    }
  }
  if(needsHuman)reply="รับทราบค่ะ เดี๋ยวให้แอดมินตรวจสอบรายละเอียดและตอบกลับให้นะคะ";
  else if(flex)reply=catalogFlexIntro(flex);
  if(!reply){needsHuman=true;reply="ขอให้แอดมินตรวจสอบรายละเอียดและตอบกลับให้นะคะ";}
  const messages:LineOutboundMessage[]= [{type:"text",text:reply},...(!needsHuman&&flex?[flex]:[])];
  return deliver(reply,messages,needsHuman,researchReview);
}
