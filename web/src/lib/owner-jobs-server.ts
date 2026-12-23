import {testServer} from "@/lib/ai/test-server";
import {filterJobs,summarizeJobs,validateJobAction,type Job,type JobFilters,type Evidence} from "@/lib/owner-jobs";
import {evidenceObjectPath,inspectEvidenceFile,jobEvidenceBucket,type EvidenceFile} from "@/lib/owner-job-evidence";
import {mutationMessage,type JobMutationResult} from "@/lib/owner-job-update-result";
import {reserveStorage} from "@/lib/owner-storage";
// Call only after the authenticated owner has been established by the server.
const columns="id,job_number,customer_id,customer_name,conversation_ref,narrative,quantity,unit,total_satang,due_date,status,steps,payments,events,created_at,updated_at";
export async function getOwnerJob(owner:string,id:string){
 const db=testServer();if(!db)throw Error("ระบบจัดการงานยังไม่พร้อม");
 const {data,error}=await db.from("synapse_test_jobs").select(columns).eq("owner_user_id",owner).eq("id",id).maybeSingle();
 if(error||!data)throw Error("ไม่พบงาน");return data as Job;
}
export async function searchOwnerJobs(owner:string, filters:JobFilters={}){
 const db=testServer();if(!db)throw Error("ระบบจัดการงานยังไม่พร้อม");
 const rows:Job[]=[];let offset=0;const pageSize=500;
 for(;;){const {data,error}=await db.from("synapse_test_jobs").select(columns).eq("owner_user_id",owner).order("id",{ascending:true}).range(offset,offset+pageSize-1);if(error)throw Error("อ่านรายการงานไม่ได้");rows.push(...(data as Job[]));if(data.length<pageSize)break;offset+=pageSize;}
 const jobs=filterJobs(rows,filters);return {jobs,summary:summarizeJobs(jobs)};
}
export async function applyConfirmedOwnerJobAction(owner:string,input:unknown,files:File[]=[]){
 const {action,payload}=validateJobAction(input),db=testServer();if(!db)throw Error("ระบบจัดการงานยังไม่พร้อม");
 const execute=async(p:Record<string,unknown>)=>{const {data,error}=await db.rpc("owner_job_mutate_checked",{p_owner:owner,p_action:action,p_payload:p});if(error)throw Error("บันทึกงานไม่ได้: ตรวจสอบข้อมูลและสถานะงาน");const result=data as JobMutationResult;if(!result||!["updated","already_current","conflict"].includes(result.outcome)||!result.job)throw Error("ไม่สามารถตรวจสอบผลบันทึกงาน");return {...result,message:mutationMessage(result)};};
 if(!files.length)return execute(payload);
 if((action!=="add_event"&&action!=="add_payment")||!payload.id||files.length>5)throw Error("แนบไฟล์ได้เฉพาะการอัปเดตและรายการชำระ สูงสุด 5 ไฟล์");
 const id=payload.id;
 const job=await getOwnerJob(owner,id);
 if(job.updated_at!==payload.expected_updated_at){const result:JobMutationResult={outcome:"conflict",job,reason:"stale"};return {...result,message:mutationMessage(result)};}
 const evidence=(payload.evidence||[]) as Evidence[];
 if(evidence.length+files.length>10)throw Error("หลักฐานรวมไม่เกิน 10 รายการ");
 const metadata=await Promise.all(files.map(inspectEvidenceFile));
 const hold=await reserveStorage(owner,files);
 const paths:string[]=[],uploaded:EvidenceFile[]=[];
 try{
  for(let i=0;i<files.length;i++){
   const file={...metadata[i],id:crypto.randomUUID()},path=evidenceObjectPath(owner,id,file.id);
   const {error}=await hold.db.storage.from(jobEvidenceBucket).upload(path,files[i],{contentType:file.content_type,upsert:false});
   if(error)throw Error("อัปโหลดหลักฐานไม่ได้");paths.push(path);uploaded.push(file);
  }
  // The CAS rejects stale or repeated mutations after upload.
  const result=await execute({...payload,evidence:[...evidence,...uploaded.map(file=>({file}))]});if(result.outcome==="conflict"){await hold.db.storage.from(jobEvidenceBucket).remove(paths);return result;}return result;
 }catch(e){
  // If the RPC transport failed after committing, a referenced file must survive.
  // Re-read before removal; on an unverifiable outcome keep files (quota remains
  // charged) rather than destroy evidence attached to a successfully saved job.
  try{const latest=await getOwnerJob(owner,id),referenced=new Set([...latest.events,...latest.payments].flatMap(r=>r.evidence).flatMap(x=>"file" in x?[x.file.id]:[]));const orphans=paths.filter(p=>!referenced.has(p.split("/").at(-1)||""));if(orphans.length)await hold.db.storage.from(jobEvidenceBucket).remove(orphans);}catch{/* conservative on uncertain outcome */}
  throw e;
 }finally{await hold.release();}
}
