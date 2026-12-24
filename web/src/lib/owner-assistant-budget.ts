import {shopResponseKeys} from "@/lib/ai/shop-response-settings";
/** One deterministic budget/selection gate before the paid model. No AI call here. */
export type OwnerContextScope="business"|"catalog"|"customer"|"jobs"|"staff"|"mixed";
type RecordData=Record<string,unknown>;
const object=(v:unknown):RecordData=>v&&typeof v==="object"&&!Array.isArray(v)?v as RecordData:{};
const list=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const bytes=(v:string)=>new TextEncoder().encode(v).length;
export const OWNER_ASSISTANT_MAX_MICROTHB=10_000_000;
export const OWNER_CONTEXT_LIMIT=32_000;
export function ownerContextScope(query:string,flags:{businessFocus?:boolean;customer?:boolean;job?:boolean;harness?:boolean}={}):OwnerContextScope{
 const q=query.trim().toLowerCase();
 const business=flags.businessFocus||/(ข้อมูลธุรกิจ|ข้อมูลร้าน|เวลาทำการ|วันหยุด|เปิดร้าน|ปิดร้าน|แบรนด์|นโยบายการตอบ|ตั้งค่าร้าน|ที่อยู่ร้าน)/.test(q);
 const catalog=/(สินค้า|วัตถุดิบ|แค็ตตาล็อก|แคตตาล็อก|คาตาล็อก|รหัสสินค้า|ราคา|สเปก|ขนาด|วัสดุ|moq)/i.test(q);
 const customer=flags.customer||/(ลูกค้า|แชต|แชท|line|web chat|ตอบข้อความ)/i.test(q);
 const jobs=flags.job||/(จัดการงาน|จ๊อบ|job|ส่งมอบ|มัดจำ|สถานะงาน)/i.test(q);
 if(flags.harness)return "mixed";
 const scopes=(["business","catalog","customer","jobs"] as const).filter((_,i)=>[business,catalog,customer,jobs][i]);
 return scopes.length===1?scopes[0]:"mixed";
}
export function scopeOwnerContext(source:RecordData,scope:OwnerContextScope):RecordData{
 const permanent=object(source.permanent);
 const catalogKeys=["products","materials","families","decorations","salesPolicy","presentation"];
 const businessKeys=["date","profileFields","profile","hours","holidays"];
 const fields=scope==="business"?businessKeys:scope==="catalog"?["date","profile",...catalogKeys]:(scope==="jobs"||scope==="staff")?["date"]:scope==="customer"?["date","profile","hours","salesPolicy","products","materials","decorations"]:Object.keys(permanent);
 const retained=Object.fromEntries(fields.filter(key=>Object.hasOwn(permanent,key)).map(key=>[key,permanent[key]]));
 const omitted=Object.keys(permanent).filter(k=>!Object.hasOwn(retained,k));
 return {...source,permanent:retained,contextCoverage:{scope,omitted,partial:omitted.length>0}};
}
const compactHistory=(raw:unknown,count:number,excerptCount:number,perMessage:number)=>{const h=object(raw);return {...h,recent:list(h.recent).slice(-count).map(row=>{const r=object(row);return {...r,text:typeof r.text==="string"&&r.text.length>perMessage?r.text.slice(0,perMessage)+" [ประวัติย่อ]":r.text}}),olderOwnerExcerpts:excerptCount?list(h.olderOwnerExcerpts).slice(-excerptCount):[]}};
function compactRecords(value:unknown,count:number){
 const all=list(value);
 // Preserve matching detailed records before the lightweight catalog index.
 const focused=all.filter(item=>Object.keys(object(item)).length>6),rest=all.filter(item=>!focused.includes(item));
 return [...focused,...rest].slice(0,Math.max(count,focused.length));
}
function compactOwnerContext(data:RecordData,level:1|2):RecordData{
 const ctx=object(data.context),history=compactHistory(data.history,level===1?8:2,level===1?2:0,level===1?500:180);
 const permanent=object(data.permanent),scope=object(data.contextCoverage).scope;
 const result:RecordData={...permanent};
 if(level===2){
  for(const key of ["products","materials","families","decorations"]){if(Array.isArray(result[key]))result[key]=compactRecords(result[key],10);}
  // Retain pertinent field values; untouched fields are not automatically invented.
  if(scope==="mixed"||scope==="customer") {
   const p=object(result.profile);
   const keys=scope==="customer"?["name","type","service_area","intake","workflow","contact","ai_rules","hours",...shopResponseKeys]:Object.keys(p).slice(0,12);
   result.profile=Object.fromEntries(keys.filter(k=>Object.hasOwn(p,k)).map(k=>[k,p[k]]));
  }
 }
 const op=object(data.operationContext),opResult:RecordData={...op};
 if(level===2&&typeof op.selectedRoom==="string"){
  const identity=op.selectedRoom.startsWith("web:")?op.selectedRoom.slice(4):op.selectedRoom;
  // For a selected room, do not burden the model with all other rooms.
  for(const [key,idKey] of [["webRooms","id"],["lineRooms","line_user_id"],["existingLinks","identity_key"]]){
   if(Array.isArray(op[key]))opResult[key]=list(op[key]).filter(row=>object(row)[idKey]===identity);
  }
  if(Array.isArray(op.knownLineIds))opResult.knownLineIds=list(op.knownLineIds).filter(id=>id===identity);
  if(Array.isArray(op.quoteRequests)){
   const quotes=list(op.quoteRequests),query=String(data.message??"");
   const exact=quotes.filter(row=>{const q=object(row);return typeof q.displayReference==="string"&&q.displayReference.length>1&&query.includes(q.displayReference)});
   const rest=quotes.filter(row=>!exact.includes(row));
   opResult.quoteRequests=[...exact,...rest].slice(0,12).map((row,i)=>{const q=object(row);return {...q,body:typeof q.body==="string"?q.body.slice(0,i<3?500:100):q.body}});
   opResult.quoteRequestCount=quotes.length;
  }
 }
 const fields=list(ctx.fields).map(raw=>{const x=object(raw);return {...x,value:typeof x.value==="string"?x.value.slice(0,level===1?100:40):x.value}});
 const coverage=object(data.contextCoverage);
 return {...data,operationContext:data.operationContext?opResult:undefined,context:{...ctx,fields,notes:typeof ctx.notes==="string"?ctx.notes.slice(0,level===1?120:0):undefined},history,permanent:result,contextCoverage:{...coverage,partial:true,trimmed:level===1?["olderHistory","formNotes"]:["olderHistory","formNotes","catalogIndex","profileOverview","otherRooms","quoteDetails"]}};
}
/** Last safe reduction: retain identities, latest facts and the selected/requested records.
 * Never trim the new Owner message, user documents or explicit action instructions. */
function minimalOwnerContext(data:RecordData):RecordData{
 const reduced=compactOwnerContext(data,2),permanent=object(reduced.permanent),coverage=object(reduced.contextCoverage);
 const query=String(data.message??"").toLowerCase(),profile=object(permanent.profile);
 const result:RecordData={...permanent};
 if(coverage.scope!=="business"){
  const keep=["name","type","service_area","intake","workflow","ai_rules"];
  result.profile=Object.fromEntries(keep.filter(k=>Object.hasOwn(profile,k)).map(k=>[k,typeof profile[k]==="string"?String(profile[k]).slice(0,60):profile[k]]));
 }
 for(const key of ["products","materials","families","decorations"]){
  if(!Array.isArray(result[key]))continue;
  result[key]=list(result[key]).map(row=>{
   const r=object(row),match=[r.id,r.code,r.name].some(v=>typeof v==="string"&&v.length>1&&query.includes(v.toLowerCase()));
   if(match){const copy={...r};delete copy.images;return copy;}
   return Object.fromEntries(["id","code","name","familyId"].filter(k=>Object.hasOwn(r,k)).map(k=>[k,r[k]]));
  });
 }
 const op=object(reduced.operationContext),selected=op.selectedRoom;
 const nextOp:RecordData={...op};
 if(typeof selected==="string"&&Array.isArray(op.quoteRequests)){
  nextOp.quoteRequests=list(op.quoteRequests).map((row,i)=>{const q=object(row);const exact=typeof q.displayReference==="string"&&query.includes(q.displayReference.toLowerCase());return {...q,body:typeof q.body==="string"?q.body.slice(0,exact?450:i<2?200:0):undefined};});
 }
 const customer=object(reduced.customerContext),nextCustomer:RecordData={...customer};
 for(const key of ["incoming","outgoing","messages"])if(Array.isArray(customer[key]))nextCustomer[key]=list(customer[key]).slice(0,4).map(row=>{const r=object(row);return {...r,body:typeof r.body==="string"?r.body.slice(0,180):r.body}});
 const ctx=object(reduced.context),fields=list(ctx.fields).map(row=>{const r=object(row);return {key:r.key,label:r.label,value:typeof r.value==="string"?r.value.slice(0,30):r.value}});
 return {...reduced,context:{...ctx,fields,notes:undefined},history:compactHistory(data.history,1,0,120),permanent:result,operationContext:reduced.operationContext?nextOp:undefined,customerContext:reduced.customerContext?nextCustomer:undefined,capabilities:list(data.capabilities).map(row=>{const r=object(row);return {page:r.page,path:r.path}}),contextCoverage:{...coverage,partial:true,trimmed:["history","formNotes","catalogIndexDetails","profileOverview","otherRooms","quoteDetails","olderCustomerMessages","capabilityDetails"]}};
}
export type OwnerPriceCaps={prompt:number;completion:number;image:number;request:number};
export const defaultOwnerPriceCaps:OwnerPriceCaps={prompt:1,completion:2,image:.001,request:0};
/** Catalog prices are USD/token. Convert to USD/million, allowing provider headroom while
 * retaining the same provider price ceiling in both the reservation and actual request. */
export function ownerModelPriceCaps(raw:unknown):OwnerPriceCaps{
 const p=object(raw),valid=(v:unknown)=>typeof v==="string"||typeof v==="number"?Number(v):NaN;
 const prompt=valid(p.prompt),completion=valid(p.completion);if(!Number.isFinite(prompt)||prompt<=0||!Number.isFinite(completion)||completion<=0)return defaultOwnerPriceCaps;
 const cacheWrite=valid(p.input_cache_write),promptCap=Math.max(prompt,Number.isFinite(cacheWrite)?cacheWrite:0)*2e6,completionCap=completion*2e6;
 return {...defaultOwnerPriceCaps,prompt:Math.min(defaultOwnerPriceCaps.prompt,promptCap),completion:Math.min(defaultOwnerPriceCaps.completion,completionCap)};
}
export function estimateOwnerReserve(system:string,input:string,maxTokens:number,rate:number,multiplier:number,images:number,caps:OwnerPriceCaps=defaultOwnerPriceCaps){
 return Math.ceil((bytes(system+input)+1024+images*2048)*caps.prompt*rate*multiplier+maxTokens*caps.completion*rate*multiplier+images*caps.image*rate*multiplier*1e6+caps.request*rate*multiplier*1e6);
}
export function fitOwnerAssistantBudget({data,scope,system,rate,multiplier,images=0,limit=OWNER_ASSISTANT_MAX_MICROTHB,maxText=OWNER_CONTEXT_LIMIT,caps=defaultOwnerPriceCaps}:{data:RecordData;scope:OwnerContextScope;system:string;rate:number;multiplier:number;images?:number;limit?:number;maxText?:number;caps?:OwnerPriceCaps}){
 if(!Number.isFinite(rate)||rate<=0||!Number.isFinite(multiplier)||multiplier<=0)return null;
 const scoped=scopeOwnerContext(data,scope);
 const extensive=object(data.plan).intent==="action"||object(data.plan).intent==="analyze";
 const candidates:[RecordData,number,number][]=[[scoped,images?6400:extensive?3200:1500,0],[compactOwnerContext(scoped,1),images?6400:extensive?2600:1100,1],[compactOwnerContext(scoped,2),images?5400:extensive?2000:700,2],[minimalOwnerContext(scoped),images?4800:extensive?1600:700,3]];
 for(const [candidate,maxTokens,level] of candidates){const input=JSON.stringify(candidate);const reserve=estimateOwnerReserve(system,input,maxTokens,rate,multiplier,images,caps);if(bytes(input)<=maxText&&reserve>0&&reserve<=limit)return {input,maxTokens,reserve,level,coverage:candidate.contextCoverage};}
 return null;
}
