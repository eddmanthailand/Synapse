export const JOB_STATUSES = ["request","quoted","confirmed","in_progress","ready","delivered","cancelled"] as const;
export type JobStatus = typeof JOB_STATUSES[number];
export const JOB_STATUS_LABELS: Record<JobStatus,string> = {request:"รอประเมินราคา",quoted:"รอยืนยันราคา",confirmed:"รับงานแล้ว",in_progress:"กำลังดำเนินงาน",ready:"รอส่งมอบ",delivered:"เสร็จสิ้น",cancelled:"ยกเลิก"};
export type Evidence = {url:string; label?:string} | {file:import("./owner-job-evidence").EvidenceFile};
export type JobStep = {id:string; assignee:string; step:string; done:boolean; skipped?:boolean; state_changed_at?:string; state_actor_id?:string};
export type JobPayment = {id:string; kind:"receipt"|"refund"|"adjustment"; amount:number; date:string; reason:string; evidence:Evidence[]; verified:boolean};
export type JobEvent = {id:string; at:string; message:string; visibility:"internal"|"customer"; evidence:Evidence[];kind?:string;actor_id?:string;actor_role?:string;from_status?:JobStatus;to_status?:JobStatus;step_id?:string;assignee?:string;done?:boolean;from_done?:boolean;to_done?:boolean;before?:Record<string,unknown>|null;after?:Record<string,unknown>};
export type Job = {id:string; job_number:string|null; customer_id:string; customer_name:string; conversation_ref:string|null; narrative:string; quantity:number; unit:string; total_satang:number|null; due_date:string|null; status:JobStatus; steps:JobStep[]; payments:JobPayment[]; events:JobEvent[]; created_at:string; updated_at:string};
export type JobFilters = {job_id?:string;customer?:string; customer_id?:string; status?:JobStatus; open?:boolean; due_from?:string; due_to?:string; assignee?:string; step?:string; pending_step?:boolean; balance_due?:boolean};
const normalize=(s:string)=>s.trim().normalize("NFKC").toLocaleLowerCase("th");
const matches=(a:string,b:string)=>normalize(a).includes(normalize(b));
export const isOpen=(j:Job)=>!!j.job_number&&!["delivered","cancelled"].includes(j.status);
export const balance=(j:Job)=>{const received=j.payments.filter(p=>p.verified).reduce((s,p)=>s+p.amount,0);return {received,due:j.total_satang===null?null:j.total_satang-received}};
export function filterJobs(jobs:Job[], f:JobFilters={}){
 return jobs.filter(j=>(!f.job_id||j.id===f.job_id)&&(!f.customer||matches(j.customer_name,f.customer))&&(!f.customer_id||j.customer_id===f.customer_id)&&(!f.status||j.status===f.status)&&(f.open===undefined||isOpen(j)===f.open)&&(!f.due_from||!!j.due_date&&j.due_date>=f.due_from)&&(!f.due_to||!!j.due_date&&j.due_date<=f.due_to)&&(!f.balance_due||(balance(j).due??0)>0)&&(!(f.assignee||f.step||f.pending_step)||j.steps.some(s=>(!f.assignee||matches(s.assignee,f.assignee))&&(!f.step||matches(s.step,f.step))&&(!f.pending_step||(!s.done&&!s.skipped))))).sort((a,b)=>(a.due_date||"9999").localeCompare(b.due_date||"9999")||a.id.localeCompare(b.id));
}
export function summarizeJobs(jobs:Job[]){const quantities:Record<string,number>=Object.create(null);for(const j of jobs){if(isOpen(j))quantities[j.unit]=(quantities[j.unit]||0)+j.quantity;}return {count:jobs.length,open_count:jobs.filter(isOpen).length,quantities,received_satang:jobs.reduce((s,j)=>s+balance(j).received,0),balance_due_satang:jobs.reduce((s,j)=>s+Math.max(0,balance(j).due??0),0)};}
const record=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("ข้อมูลไม่ถูกต้อง");return v as Record<string,unknown>};
const str=(v:unknown,max=200,optional=false)=>{if(v==null&&optional)return "";if(typeof v!=="string"||v.trim().length>max||(!optional&&!v.trim()))throw Error("ข้อความไม่ถูกต้อง");return v.trim()};
const date=(v:unknown)=>{const s=str(v,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||Number.isNaN(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw Error("วันที่ไม่ถูกต้อง");return s;};
const integer=(v:unknown,min:number,max:number)=>{if(typeof v!=="number"||!Number.isSafeInteger(v)||v<min||v>max)throw Error("จำนวนไม่ถูกต้อง");return v;};
const uuid=(v:unknown)=>{const s=str(v,36);if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s))throw Error("รหัสไม่ถูกต้อง");return s;};
const attachments=(v:unknown):Evidence[]=>{if(v==null)return [];if(!Array.isArray(v)||v.length>10)throw Error("หลักฐานไม่ถูกต้อง");return v.map(entry=>{const e=record(entry),url=str(e.url,2048);if(!/^https:\/\//i.test(url)||!new URL(url).hostname)throw Error("ลิงก์หลักฐานต้องเป็น HTTPS");return {url,label:str(e.label,100,true)};});};
const details=(o:Record<string,unknown>)=>({customer_id:uuid(o.customer_id),customer_name:str(o.customer_name,200),conversation_ref:str(o.conversation_ref,250,true)||null,narrative:str(o.narrative,20000),quantity:integer(o.quantity,1,100000000),unit:str(o.unit,40),total_satang:o.total_satang==null?null:integer(o.total_satang,0,100000000000),due_date:o.due_date?date(o.due_date):null});
export function validateJobAction(body:unknown){
 const o=record(body);if(o.confirmed!==true)throw Error("ต้องยืนยันก่อนบันทึก");const action=str(o.action,40);
 if(action==="create_job")return {action,payload:{...details(o),request_id:uuid(o.request_id),draft_request_id:uuid(o.draft_request_id),conversation_id:uuid(o.conversation_id)}};
 if(action==="create_request")return {action,payload:{...details(o),request_id:uuid(o.request_id)}};
 const id=uuid(o.id),expected_updated_at=str(o.expected_updated_at,50);if(Number.isNaN(Date.parse(expected_updated_at)))throw Error("รุ่นข้อมูลไม่ถูกต้อง");
 switch(action){
 case "edit_details":return {action,payload:{id,expected_updated_at,...details(o)}};
 case "confirm_order":case "mark_quoted":return {action,payload:{id,expected_updated_at}};
 case "set_status": {const status=str(o.status,30);if(!["confirmed","in_progress","ready","delivered","cancelled"].includes(status))throw Error("สถานะไม่ถูกต้อง");return {action,payload:{id,expected_updated_at,status}};}
 case "add_event":return {action,payload:{id,expected_updated_at,message:str(o.message,5000),visibility:o.visibility==="customer"?"customer":"internal",evidence:attachments(o.evidence)}};
 case "reassign_customer":return {action,payload:{id,expected_updated_at,customer_id:uuid(o.customer_id),customer_name:str(o.customer_name,200)}};
 case "set_job_photo":{const source=str(o.source,20);if(!["catalog","upload","clear"].includes(source))throw Error("เลือกแหล่งรูปให้ถูกต้อง");return {action,payload:{id,expected_updated_at,source,...(source==="catalog"?{product_id:uuid(o.product_id),image_id:uuid(o.image_id)}:{})}};}
 case "edit_workflow":return {action,payload:{id,expected_updated_at,workflow:validateWorkflow(o.workflow)}};
 case "add_step":return {action,payload:{id,expected_updated_at,assignee:str(o.assignee,100),step:str(o.step,100)}};
 case "set_step_done":if(typeof o.done!=="boolean")throw Error("สถานะขั้นตอนไม่ถูกต้อง");return {action,payload:{id,expected_updated_at,step_id:uuid(o.step_id),done:o.done,...(o.assignee===undefined?{}:{assignee:str(o.assignee,100)})}};
 case "add_payment": {const kind=str(o.kind,20),amount=integer(o.amount,-100000000000,100000000000),reason=str(o.reason,500,true);if(!["receipt","refund","adjustment"].includes(kind)||!amount||(kind==="receipt"&&amount<0)||(kind==="refund"&&amount>0)||(kind!=="receipt"&&!reason))throw Error("ระบุยอดและเหตุผลให้ถูกต้อง");return {action,payload:{id,expected_updated_at,kind,amount,date:date(o.date),reason,evidence:attachments(o.evidence),verified:o.verified===true}};}
 case "verify_payment":return {action,payload:{id,expected_updated_at,payment_id:uuid(o.payment_id)}};
 default:throw Error("ไม่รองรับคำสั่ง");
 }
}
export function parseJobFilters(q:URLSearchParams):JobFilters{
 const f:JobFilters={};if(q.has("job_id"))f.job_id=uuid(q.get("job_id")); if(q.has("customer"))f.customer=str(q.get("customer"),200,true);if(q.has("customer_id"))f.customer_id=str(q.get("customer_id"),150);if(q.has("status")){const s=q.get("status") as JobStatus;if(!JOB_STATUSES.includes(s))throw Error("สถานะไม่ถูกต้อง");f.status=s;}if(q.has("open"))f.open=q.get("open")==="true";if(q.has("due_from"))f.due_from=date(q.get("due_from"));if(q.has("due_to"))f.due_to=date(q.get("due_to"));if(q.has("assignee"))f.assignee=str(q.get("assignee"),100,true);if(q.has("step"))f.step=str(q.get("step"),100,true);if(q.has("pending_step"))f.pending_step=q.get("pending_step")==="true";if(q.has("balance_due"))f.balance_due=q.get("balance_due")==="true";return f;
}

export type WorkflowRow = {id?:string;step:string;assignee:string;skipped:boolean};
export function validateWorkflow(value:unknown):WorkflowRow[]{
 if(!Array.isArray(value)||value.length>100)throw Error("ขั้นตอนงานต้องไม่เกิน 100 รายการ");
 const seen=new Set<string>();
 return value.map(raw=>{const o=record(raw);const id=o.id==null?undefined:uuid(o.id);if(id&&seen.has(id))throw Error("ขั้นตอนซ้ำ");if(id)seen.add(id);if(typeof o.skipped!=="boolean")throw Error("สถานะข้ามขั้นตอนไม่ถูกต้อง");return {...(id?{id}:{}),step:str(o.step,100),assignee:str(o.assignee,100,true),skipped:o.skipped};});
}
export function workflowRows(job:Job):WorkflowRow[]{return job.steps.map(s=>({id:s.id,step:s.step,assignee:s.assignee,skipped:!!s.skipped}));}
/** Keep every persisted step and its identity/completion information; skip instead of deleting history. */
export function applyWorkflow(job:Job, requested:WorkflowRow[], makeId=()=>crypto.randomUUID()):{steps:JobStep[];changed:boolean}{
 if(!job.job_number||["delivered","cancelled"].includes(job.status))throw Error("แก้โฟลว์ได้เฉพาะงานที่รับและยังเปิดอยู่");
 const old=new Map(job.steps.map(s=>[s.id,s]));const kept=new Set(requested.flatMap(s=>s.id?[s.id]:[]));
 if(job.steps.some(s=>!kept.has(s.id)))throw Error("ขั้นตอนเดิมต้องอยู่ครบ ใช้ข้ามขั้นตอนแทนการลบ");
 const steps=requested.map(r=>{if(!r.id)return {id:makeId(),step:r.step,assignee:r.assignee,done:false,skipped:r.skipped};const prior=old.get(r.id);if(!prior)throw Error("ไม่พบขั้นตอนในงานนี้");if(prior.done&&r.skipped&&!prior.skipped)throw Error("ขั้นตอนเสร็จแล้วไม่สามารถข้ามได้");return {...prior,step:r.step,assignee:r.assignee,skipped:r.skipped};});
 const changed=JSON.stringify(workflowRows(job))!==JSON.stringify(requested);
 return {steps,changed};
}

export function jobPhoto(job:Pick<Job,"events">){
 const event=[...job.events].reverse().find(e=>e.kind==="job_photo_changed");
 const asset=event?.evidence.find(e=>"file" in e);
 return asset&&"file" in asset?{file:asset.file,source:event?.after?.source,product_id:event?.after?.product_id,image_id:event?.after?.image_id}:null;
}
