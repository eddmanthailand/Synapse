import type {SupabaseClient} from "@supabase/supabase-js";
import {projectCustomerJobStatus,validStatusJobId,type CustomerJobStatus} from "./customer-job-status";
export const jobStatusLimit=10;
export type StatusQuery={numbers:string[]};
export function customerJobStatusIntent(text:string):StatusQuery|null{
 const normalized=text.normalize("NFKC").trim();
 const matches=[...normalized.matchAll(/\bJOB-([0-9]{1,16})\b/gi)].map(m=>"JOB-"+m[1]);
 const numbers=[...new Set(matches)];
 if(numbers.length)return {numbers:numbers.slice(0,jobStatusLimit)};
 if(/(?:สถานะ|ความคืบหน้า|ติดตาม|เช็ค|เช็ก|ตรวจสอบ|อัปเดต|อัพเดต|อับเดต|เลขที่|เลข|ถึงไหน|เสร็จหรือยัง|เสร็จรึยัง|เสร็จยัง|กำหนดส่ง).{0,22}(?:งาน|จ๊อบ|จ็อบ|ออเดอร์|คำสั่งซื้อ|โปรเจกต์)|(?:งาน|จ๊อบ|จ็อบ|ออเดอร์|คำสั่งซื้อ|โปรเจกต์).{0,32}(?:ถึงไหน|สถานะ|ความคืบหน้า|เสร็จหรือยัง|เสร็จรึยัง|เสร็จยัง|เสร็จเมื่อ|กำหนดส่ง|ส่งวันไหน|ส่งเมื่อไหร่|เลขที่|เลขอะไร)|(?:job|order|project)\s+(?:number|status|progress)|(?:status|progress)\s+of\s+(?:my\s+)?(?:job|order|project)/i.test(normalized))return {numbers:[]};
 return null;
}
export type StatusLookup={kind:"matched";jobs:CustomerJobStatus[];more:boolean}|{kind:"none"|"unverified"|"unavailable"};
// Caller derives channel/identity from authenticated Web Chat session or signed LINE
// webhook + tenant/destination-scoped inbound row. Never accept these from request text.
export async function readCustomerJobStatus(db:SupabaseClient,owner:string,channel:"web"|"line",identityKey:string,query:StatusQuery):Promise<StatusLookup>{
 try{
  if(!owner||(channel==="web"?!validStatusJobId(identityKey):!/^U[0-9a-f]{32}$/i.test(identityKey)))return {kind:"unverified"};
  const identity=await db.from("synapse_test_customer_identities").select("customer_id").eq("owner_id",owner).eq("channel",channel).eq("identity_key",identityKey).maybeSingle();
  if(identity.error)return {kind:"unavailable"};
  if(!identity.data||!validStatusJobId(identity.data.customer_id))return {kind:"unverified"};
  let jobsQuery=db.from("synapse_test_jobs").select("job_number,status,due_date").eq("owner_user_id",owner).eq("customer_id",identity.data.customer_id).not("job_number","is",null).not("status","in","(request,quoted)");
  if(query.numbers.length)jobsQuery=jobsQuery.in("job_number",query.numbers);
  const rows=await jobsQuery.order("job_number",{ascending:false}).limit(jobStatusLimit+1);
  if(rows.error)return {kind:"unavailable"};
  const jobs=(rows.data??[]).flatMap(row=>{const projected=projectCustomerJobStatus(row);return projected?[projected]:[];});
  return jobs.length?{kind:"matched",jobs:jobs.slice(0,jobStatusLimit),more:jobs.length>jobStatusLimit}:{kind:"none"};
 }catch{return {kind:"unavailable"};}
}
export function customerJobStatusReply(result:StatusLookup):string{
 if(result.kind==="unavailable")return "ขออภัยค่ะ ระบบตรวจสอบสถานะงานไม่ได้ในขณะนี้ กรุณาลองใหม่ภายหลังหรือติดต่อเจ้าของร้านนะคะ";
 if(result.kind==="unverified")return "ยังไม่สามารถยืนยันงานที่เชื่อมกับบัญชีนี้ได้ค่ะ กรุณาติดต่อเจ้าของร้านเพื่อเชื่อมข้อมูลลูกค้าก่อนนะคะ";
 if(result.kind==="none")return "ไม่พบงานที่ตรงกับข้อมูลในบัญชีของคุณค่ะ หากมีคำสั่งซื้ออยู่ กรุณาตรวจสอบเลขที่งานหรือติดต่อเจ้าของร้านนะคะ";
 // TypeScript discriminant narrows the matched variant explicitly.
 if(result.kind!=="matched")return "ยังไม่สามารถตรวจสอบสถานะงานได้ค่ะ";
 return "สถานะงานของคุณค่ะ\n"+result.jobs.map(job=>job.jobNumber+" · "+job.status+(job.dueDate?" · กำหนดส่ง "+job.dueDate:"")).join("\n")+(result.more?"\nมีงานเพิ่มเติม กรุณาระบุเลขที่งานเพื่อดูรายการอื่นค่ะ":"");
}
