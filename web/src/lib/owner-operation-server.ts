import {listOwnerInternalCosts,readOwnerInternalCost,writeOwnerInternalCost} from "./catalog-internal-cost-server"; import {parseCost,costText} from "./catalog-internal-cost"; import {POST as internalCostWrite} from "@/app/api/admin/catalog-internal-cost/route"; import {listOwnerStaff} from "./owner-staff-server"; import {prepareStaffProposal} from "./owner-staff-assistant"; import {staffSameFields,type StaffFields} from "./owner-staff"; import {POST as staffWrite} from "@/app/api/admin/owner-staff/route"; import type {SupabaseClient} from "@supabase/supabase-js";
import {createHash,randomUUID} from "node:crypto";
import {NextRequest} from "next/server";
import {testServer} from "@/lib/ai/test-server";
import {fetchLineQuota} from "@/lib/line/quota";
import {resolveTestDestination} from "@/lib/line/test-account";
import {defaultStaffName} from "@/lib/web-chat/sender";
import {parseOwnerOperation,ownerOperationLabel,type OwnerOperation} from "./owner-operation";
import {POST as publish} from "@/app/api/admin/catalog-publication/route";
import {PATCH as webWaiting,PUT as webSender} from "@/app/api/admin/web-chat/route";
import {POST as lineControl} from "@/app/api/admin/line-test-inbox/control/route";
import {readOpenQuotes} from "./chat-quote-requests";
import {POST as quoteRequestState} from "@/app/api/admin/owner-customers/quote-requests/route";
import {readChatProfile,validatedProfileValue} from "./owner-chat-profile";
import {PUT as customerProfile} from "@/app/api/admin/owner-customers/chat-profile/route";
import {POST as customerLink} from "@/app/api/admin/owner-customers/link/route";
import type {OperationProposal} from "./owner-assistant-actions";

type Context={db:SupabaseClient;owner:string};
type Checked={before:unknown;after:unknown;label:string;payload:Record<string,unknown>;path:string;method:"POST"|"PATCH"|"PUT";changes?:OperationProposal["changes"]};
const checked=async(ctx:Context,op:OwnerOperation):Promise<Checked>=>{
 const svc=testServer();if(!svc)throw Error("ระบบยังไม่พร้อม");
 const label=ownerOperationLabel(op);
 if(op.operation==="staff_create"||op.operation==="staff_edit"){
  const rows=await listOwnerStaff(ctx.owner),existing=rows.find(r=>r.id===op.id);
  if(op.operation==="staff_create"&&existing)throw Error("รหัสทีมนี้มีข้อมูลแล้ว");
  const proposal=prepareStaffProposal(op.operation==="staff_create"?{action:"create",fields:op.fields}:{action:"edit",id:op.id,patch:op.patch},rows,()=>op.id);
  const before=existing?{team_name:existing.team_name,person_name:existing.person_name,work_type:existing.work_type,enabled:existing.enabled,version:existing.updated_at}:{exists:false};
  return {label:proposal.title,before,after:proposal.action.fields,payload:proposal.action,path:"owner-staff",method:"POST",changes:proposal.changes};
 }
 if(op.operation==="catalog_internal_cost"){
  const state=await readOwnerInternalCost(ctx.owner,op.itemKind,op.itemId),before=parseCost(state.cost);
  const after=parseCost({...before,...(Object.hasOwn(op,"unit_cost_satang")?{unit_cost_satang:op.unit_cost_satang}:{}),...(Object.hasOwn(op,"cost_unit")?{cost_unit:op.cost_unit}:{}),...(Object.hasOwn(op,"notes")?{notes:op.notes}:{})});
  return {label:label+" · "+state.label,before:{...before,version:state.cost.revision},after,payload:{kind:op.itemKind,id:op.itemId,expectedRevision:state.cost.revision,confirmed:true,...after},path:"catalog-internal-cost",method:"POST"};
 }
 if(op.operation==="catalog_publication"){
  const {data,error}=await svc.from("line_test_catalog_publication").select("enabled,updated_at").eq("owner_id",ctx.owner).maybeSingle();if(error)throw Error("อ่านสถานะไม่ได้");
  return {label,before:{enabled:!!data?.enabled,version:data?.updated_at??null},after:{enabled:op.enabled},payload:{enabled:op.enabled,expectedUpdatedAt:data?.updated_at??null},path:"catalog-publication",method:"POST"};
 }
 if(op.operation==="web_waiting"){
  const {data,error}=await svc.from("web_chat_customers").select("id,display_name,waiting").eq("owner_id",ctx.owner).eq("id",op.customerId).maybeSingle();if(error||!data)throw Error("ไม่พบห้อง Web Chat");
  return {label:label+" · "+data.display_name,before:{waiting:data.waiting},after:{waiting:op.waiting},payload:{customer:op.customerId,waiting:op.waiting,expectedWaiting:data.waiting},path:"web-chat",method:"PATCH"};
 }
 if(op.operation==="web_sender"){
  const {data,error}=await svc.from("web_chat_sender_settings").select("display_name,updated_at").eq("owner_id",ctx.owner).maybeSingle();if(error)throw Error("ยังอ่านชื่อผู้ตอบไม่ได้");
  return {label,before:{displayName:data?.display_name??defaultStaffName,version:data?.updated_at??null},after:{displayName:op.displayName},payload:{displayName:op.displayName,expectedUpdatedAt:data?.updated_at??null},path:"web-chat",method:"PUT"};
 }
 if(op.operation==="line_control"){
  const destination=await resolveTestDestination();if(!destination)throw Error("LINE ไม่พร้อม");
  const [i,state]=await Promise.all([ctx.db.from("line_test_inbox").select("line_user_id").eq("owner_id",ctx.owner).eq("destination",destination).eq("line_user_id",op.userId).limit(1),svc.from("line_test_ai_control").select("enabled,waiting,human_until,updated_at").eq("owner_id",ctx.owner).eq("destination",destination).eq("line_user_id",op.userId).maybeSingle()]);
  if(i.error||!i.data?.length||state.error)throw Error("ไม่พบห้อง LINE");
  return {label:label+" · "+op.userId.slice(-6),before:{enabled:!!state.data?.enabled,waiting:!!state.data?.waiting,humanUntil:state.data?.human_until??null,version:state.data?.updated_at??null},after:{enabled:op.enabled,waiting:false,humanUntil:null},payload:{userId:op.userId,enabled:op.enabled,expectedUpdatedAt:state.data?.updated_at??null},path:"line-test-inbox/control",method:"POST"};
 }
 if(op.operation==="quote_request_state"){
  const result=await readOpenQuotes(svc,ctx.owner,op.channel,op.identityKey);const quote=result.requests.find(q=>q.source_id===op.sourceId);
  if(!result.ready||!quote)throw Error("ไม่พบคำขอที่เปลี่ยนสถานะได้");
  if(quote.status!=="pending"&&quote.status!=="unknown")throw Error("สถานะคำขอเปลี่ยนแล้ว");
  return {label:label+" · "+quote.source_id.slice(-8),before:{status:quote.status,request:quote.body.slice(0,500)},after:{status:op.status},payload:{channel:op.channel,identityKey:op.identityKey,sourceId:op.sourceId,expected:quote.status,status:op.status,confirmed:true},path:"owner-customers/quote-requests",method:"POST"};
 }
 if(op.operation==="crm_manager_link"){
  const p=await readChatProfile(svc,ctx.owner,op.channel,op.identityKey);if(!p.customer||!p.managerLinkReady||!p.channels.includes("line"))throw Error("ยังไม่พร้อมบันทึกลิงก์ห้อง LINE OA ถาวร");
  return {label:label+" · "+p.customer.display_name+" (ยืนยันว่าตรงห้องจริง)",before:{customerId:p.customer.id,value:p.managerStoredLink??null},after:{value:op.value},payload:{channel:op.channel,identityKey:op.identityKey,customerId:p.customer.id,field:"line_manager_url",expectedValue:p.managerStoredLink??null,value:op.value,confirmed:true},path:"owner-customers/chat-profile",method:"PUT"};
 }
 if(op.operation==="crm_profile"){
  const p=await readChatProfile(svc,ctx.owner,op.channel,op.identityKey);if(!p.customer)throw Error("ยังไม่เชื่อมทะเบียนลูกค้า กรุณาเชื่อมก่อนแก้ข้อมูล");
  const value=validatedProfileValue(p.customer,op.field,op.value);
  return {label:label+" · "+p.customer.display_name+" · "+op.field,before:{customerId:p.customer.id,value:p.customer[op.field]},after:{value},payload:{channel:op.channel,identityKey:op.identityKey,customerId:p.customer.id,field:op.field,expectedValue:p.customer[op.field],value,confirmed:true},path:"owner-customers/chat-profile",method:"PUT"};
 }
 const [customer,identity,existing]=await Promise.all([
  ctx.db.from("synapse_test_customers").select("id,display_name").eq("owner_id",ctx.owner).eq("id",op.customerId).maybeSingle(),
  op.channel==="web"?svc.from("web_chat_customers").select("id,display_name").eq("owner_id",ctx.owner).eq("id",op.identityKey).limit(1):svc.from("line_test_inbox").select("line_user_id").eq("owner_id",ctx.owner).eq("line_user_id",op.identityKey).limit(1),
  ctx.db.from("synapse_test_customer_identities").select("customer_id").eq("owner_id",ctx.owner).eq("channel",op.channel).eq("identity_key",op.identityKey).maybeSingle()
 ]);
 if(customer.error||!customer.data||identity.error||!identity.data?.length||existing.error)throw Error("ไม่พบข้อมูลลูกค้าหรือช่องทางที่ยืนยันแล้ว");
 if(existing.data)throw Error(existing.data.customer_id===op.customerId?"ช่องทางนี้เชื่อมกับลูกค้าแล้ว":"ช่องทางนี้เชื่อมกับลูกค้าอื่น ไม่ย้ายประวัติ");
 return {label:label+" · "+customer.data.display_name,before:{linked:false},after:{customer:customer.data.display_name,channel:op.channel,identity:op.identityKey.slice(-6)},payload:{customerId:op.customerId,channel:op.channel,identityKey:op.identityKey,confirmed:true},path:"owner-customers/link",method:"POST"};
};
const fingerprint=(owner:string,op:OwnerOperation,state:Checked)=>createHash("sha256").update(JSON.stringify([owner,op,state.before,state.after])).digest("hex");
/** Model input never chooses a create ID; the proposal retains the server UUID for confirmation. */
export function staffOperationInput(raw:unknown,id:()=>string=randomUUID):unknown{
 if(raw&&typeof raw==="object"&&!Array.isArray(raw)&&(raw as Record<string,unknown>).operation==="staff_create"){
  if(Object.hasOwn(raw,"id"))throw Error("ระบบเป็นผู้กำหนดรหัสทีมใหม่");
  return {...raw,id:id()};
 }return raw;
}
export function staffOperationEvidence(raw:unknown,rows:import("./owner-staff").OwnerStaff[],searchTerms:string[]=[]){
 const op=parseOwnerOperation(staffOperationInput(raw,()=>"12345678-1234-4123-8123-123456789abc"));
 if(op.operation!=="staff_create"&&op.operation!=="staff_edit")throw Error("ไม่ใช่คำสั่งทะเบียนทีม");
 if(op.operation==="staff_edit"){
  const names=searchTerms.map(x=>x.trim().toLowerCase());
  const exactTeam=rows.filter(r=>names.includes(r.team_name.toLowerCase()));
  const exactPerson=rows.filter(r=>names.includes(r.person_name.toLowerCase()));
  const targets=exactTeam.length?exactTeam:exactPerson;
  if(targets.length>1)throw Error("มีหลายทีมตรงกับชื่อ กรุณาระบุชื่อทีมให้ชัดเจน");
  if(targets.length===1&&targets[0].id!==op.id)throw Error("ทีมที่ระบุไม่ตรงกับข้อมูลจริง");
 }
 const p=prepareStaffProposal(op.operation==="staff_create"?{action:"create",fields:op.fields}:{action:"edit",id:op.id,patch:op.patch},rows,()=>op.id);
 return {valid:true as const,title:p.title,changes:p.changes,alreadyCurrent:p.alreadyCurrent,accessChange:false};
}
export async function prepareOwnerOperation(ctx:Context,raw:unknown):Promise<OperationProposal>{
 const op=parseOwnerOperation(staffOperationInput(raw)),state=await checked(ctx,op);
 if(typeof state.before==="object"&&state.before&&Object.entries(state.after as Record<string,unknown>).every(([k,v])=>(state.before as Record<string,unknown>)[k]===v))throw Error("สถานะตรงกับคำสั่งแล้ว ไม่ต้องบันทึกซ้ำ");
 return {action:{kind:"operation",patch:op},area:"operation",version:fingerprint(ctx.owner,op,state),title:state.label,changes:state.changes??[{label:state.label,before:displayState(state.before),after:displayState(state.after)}]};
}
export async function executeOwnerOperation(ctx:Context,request:Request,raw:{patch?:unknown},version:string|null){
 const op=parseOwnerOperation(raw.patch);let state:Checked;
 try{state=await checked(ctx,op);}catch(e){if(op.operation==="staff_create"||op.operation==="staff_edit")return Response.json({error:"ข้อมูลทะเบียนทีมเปลี่ยนแล้ว กรุณาตรวจใหม่"},{status:409});throw e;}
 if(version!==fingerprint(ctx.owner,op,state))return Response.json({error:"ข้อมูลเปลี่ยนแล้ว กรุณาตรวจใหม่"},{status:409});
 const internal=new NextRequest(new URL("/api/admin/"+state.path,request.url),{method:state.method,headers:{"Content-Type":"application/json",origin:new URL(request.url).origin},body:JSON.stringify(state.payload)});
 const result=await (op.operation==="staff_create"||op.operation==="staff_edit"?staffWrite:op.operation==="catalog_internal_cost"?internalCostWrite:op.operation==="catalog_publication"?publish:op.operation==="web_waiting"?webWaiting:op.operation==="web_sender"?webSender:op.operation==="line_control"?lineControl:(op.operation==="crm_profile"||op.operation==="crm_manager_link")?customerProfile:op.operation==="quote_request_state"?quoteRequestState:customerLink)(internal);
 if(!result.ok)return result;
 // Same manual handler accepted the write; independently re-read actual state.
 // CRM has unique identity constraints and checked() rejects an already linked row.
 if(op.operation==="staff_create"||op.operation==="staff_edit"){
  const actual=(await listOwnerStaff(ctx.owner)).find(r=>r.id===op.id);
  if(!actual||!staffSameFields(actual,state.after as StaffFields))return Response.json({error:"ยังยืนยันผลบันทึกทะเบียนทีมไม่ได้"},{status:409});
 }
 else if(op.operation==="quote_request_state"){const svc=testServer();if(!svc)return Response.json({error:"ยังอ่านผลไม่ได้"},{status:409});const {data,error}=await svc.from("chat_test_quote_requests").select("status").eq("owner_id",ctx.owner).eq("channel",op.channel).eq("conversation_key",op.identityKey).eq("source_id",op.sourceId).maybeSingle();if(error||data?.status!==op.status)return Response.json({error:"ยังยืนยันสถานะไม่ได้"},{status:409});}
 else if(op.operation==="crm_link"){const {data,error}=await ctx.db.from("synapse_test_customer_identities").select("customer_id").eq("owner_id",ctx.owner).eq("channel",op.channel).eq("identity_key",op.identityKey).maybeSingle();if(error||data?.customer_id!==op.customerId)return Response.json({error:"ยังยืนยันผลเชื่อมไม่ได้"},{status:409});}
 else {const after=await checked(ctx,op);if(!Object.entries(state.after as Record<string,unknown>).every(([k,v])=>(after.before as Record<string,unknown>)[k]===v))return Response.json({error:"ยังยืนยันผลบันทึกไม่ได้ กรุณาโหลดใหม่"},{status:409});}
 return Response.json({ok:true});
}

function displayState(raw:unknown){const s=raw as Record<string,unknown>;return Object.entries(s).filter(([k])=>k!=="version"&&k!=="customerId"&&k!=="body"&&k!=="request").map(([k,v])=>k==="unit_cost_satang"?(v===null?"ยังไม่ระบุ":costText(Number(v))):k==="status"?({pending:"รอประเมินราคา",resolved:"ประเมินแล้ว",cancelled:"ยกเลิกแล้ว",unknown:"ยังไม่ยืนยันสถานะ"} as Record<string,string>)[String(v)]??String(v):k==="enabled"?v?"เปิด":"ปิด":k==="waiting"?v?"รอคนดูแล":"พร้อมให้ AI ดูแล":k==="humanUntil"?"พักถึง "+(v??"ไม่กำหนด"):k==="linked"?v?"เชื่อมแล้ว":"ยังไม่เชื่อม":k==="customer"?"ลูกค้า "+v:k==="channel"?"ช่องทาง "+v:k==="identity"?"รหัสลงท้าย "+v:String(v??"")).join(" · ");}
export async function ownerOperationContext(ctx:Context,query:string,selected?:string,staffRequested=false){
 if(!staffRequested&&!/พนักงาน|ทะเบียนทีม|รายชื่อทีม|ผู้รับผิดชอบ|ทีมตัด|ทีมเย็บ|ทีมแพ็ก|ทีมแพ็ค|ทีมขนส่ง|ต้นทุน|ข้อมูลภายใน|แค็?ต{1,2}าล็อก|เผยแพร่|ลิงก์|ชื่อผู้ตอบ|ลูกค้า|เว็บแช|web chat|LINE|ไลน์|รายห้อง|รอคน|AI Admin|โควตา|โควต้า|แพ็กเกจ/i.test(query)&&!selected)return undefined;
 const svc=testServer();if(!svc)return undefined;
 const data:Record<string,unknown>={};if(staffRequested||/พนักงาน|ทะเบียนทีม|รายชื่อทีม|ผู้รับผิดชอบ|ทีมตัด|ทีมเย็บ|ทีมแพ็ก|ทีมแพ็ค|ทีมขนส่ง/.test(query))data.staff=await listOwnerStaff(ctx.owner);if(/ต้นทุน|ข้อมูลภายใน/.test(query)){data.internalCosts=await listOwnerInternalCosts(ctx.owner);}
 if(/โควตา|โควต้า|แพ็กเกจ.*LINE|LINE.*แพ็กเกจ/i.test(query)){const dest=await resolveTestDestination();data.lineQuota=dest?await fetchLineQuota(dest,process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN):null;}
 if(/แค็?ต{1,2}าล็อก|เผยแพร่|ลิงก์/i.test(query)){const p=await svc.from("line_test_catalog_publication").select("enabled").eq("owner_id",ctx.owner).maybeSingle();if(!p.error)data.catalogPublished=!!p.data?.enabled;}
 if(/ชื่อผู้ตอบ|เว็บแช|web chat|รายห้อง|ลูกค้า|รอคน|AI Admin/i.test(query)||selected){
  const [w,s]=await Promise.all([svc.from("web_chat_customers").select("id,display_name,waiting").eq("owner_id",ctx.owner).order("created_at",{ascending:false}).limit(30),svc.from("web_chat_sender_settings").select("display_name").eq("owner_id",ctx.owner).maybeSingle()]);
  if(!w.error)data.webRooms=w.data;if(!s.error)data.webSender=s.data?.display_name??defaultStaffName;
 }
 if(/LINE|ไลน์|เชื่อม|รายห้อง|ลูกค้า|AI Admin/i.test(query)||selected){const dest=await resolveTestDestination();if(dest){const l=await svc.from("line_test_ai_control").select("line_user_id,enabled,waiting").eq("owner_id",ctx.owner).eq("destination",dest).limit(30);if(!l.error)data.lineRooms=l.data;const m=await svc.from("line_test_inbox").select("line_user_id").eq("owner_id",ctx.owner).eq("destination",dest).order("occurred_at",{ascending:false}).limit(70);if(!m.error)data.knownLineIds=[...new Set(m.data?.map(x=>x.line_user_id)??[])].slice(0,30);}}
 if(/ลูกค้า|เชื่อม|ทะเบียน/i.test(query)){const c=await ctx.db.from("synapse_test_customers").select("id,display_name,company").eq("owner_id",ctx.owner).order("created_at",{ascending:false}).limit(30);if(!c.error)data.customers=c.data;const links=await ctx.db.from("synapse_test_customer_identities").select("customer_id,channel,identity_key").eq("owner_id",ctx.owner).limit(100);if(!links.error)data.existingLinks=links.data;}
 if(selected){data.selectedRoom=selected;const channel=selected.startsWith("web:")?"web":"line",identity=channel==="web"?selected.slice(4):selected;const quotes=await readOpenQuotes(svc,ctx.owner,channel,identity);data.quoteRequests=quotes.requests.map(q=>({...q,displayReference:"#"+q.source_id.slice(-8)}));data.quoteRequestsReady=quotes.ready;}
 return data;
}
