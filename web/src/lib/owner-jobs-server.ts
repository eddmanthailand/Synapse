import {testServer} from "@/lib/ai/test-server";
import {filterJobs,summarizeJobs,validateJobAction,applyWorkflow,workflowRows,jobPhoto,type WorkflowRow,type Job,type JobFilters,type Evidence} from "@/lib/owner-jobs";
import {evidenceObjectPath,inspectEvidenceFile,jobEvidenceBucket,type EvidenceFile} from "@/lib/owner-job-evidence";
import {mutationMessage,type JobMutationResult} from "@/lib/owner-job-update-result";
import {parseProductionDraftText,productionNarrative,productionTotals} from "@/lib/owner-production-draft";
import {catalogImageBucket} from "@/lib/catalog-media";
import type {Catalog} from "@/lib/business-catalog";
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
export async function jobCatalogPhotoChoices(owner:string){
 const db=testServer();if(!db)throw Error("ระบบจัดการงานยังไม่พร้อม");
 const {data,error}=await db.from("business_catalog_template_sandbox").select("data").eq("owner_id",owner).eq("template_id","make-to-order").maybeSingle();
 if(error)throw Error("อ่านแค็ตตาล็อกไม่ได้");
 const catalog=data?.data as Catalog|undefined;
 return (catalog?.products??[]).flatMap(p=>(p.images??[]).map(i=>({product_id:p.id,product_name:p.name,code:p.code,image_id:i.id})));
}
export async function applyConfirmedOwnerJobAction(owner:string,input:unknown,files:File[]=[]){
 const {action,payload}=validateJobAction(input),db=testServer();if(!db)throw Error("ระบบจัดการงานยังไม่พร้อม");
 const execute=async(p:Record<string,unknown>)=>{const {data,error}=await db.rpc("owner_job_mutate_checked",{p_owner:owner,p_action:action,p_payload:p});if(error)throw Error("บันทึกงานไม่ได้: ตรวจสอบข้อมูลและสถานะงาน");const result=data as JobMutationResult;if(!result||!["updated","already_current","conflict"].includes(result.outcome)||!result.job)throw Error("ไม่สามารถตรวจสอบผลบันทึกงาน");return {...result,message:mutationMessage(result)};};
 if(action==="reassign_customer"){
  if(files.length)throw Error("ไม่รองรับไฟล์ในคำสั่งเปลี่ยนลูกค้า");
  const p=payload as Record<string,unknown>,id=String(p.id),expected=String(p.expected_updated_at),job=await getOwnerJob(owner,id);
  const conflict=(j:Job)=>({outcome:"conflict" as const,job:j,reason:"stale",message:"งานมีข้อมูลใหม่ กรุณาตรวจสอบและยืนยันใหม่"});
  if(job.updated_at!==expected)return conflict(job);
  const {data:customer,error:lookup}=await db.from("synapse_test_customers").select("id,display_name").eq("owner_id",owner).eq("id",p.customer_id).maybeSingle();
  if(lookup||!customer||customer.display_name!==p.customer_name)throw Error("ลูกค้าไม่ตรงกับทะเบียนของร้าน");
  if(job.customer_id===customer.id)return {outcome:"already_current" as const,job,message:"งานผูกกับลูกค้านี้แล้ว ไม่บันทึกซ้ำ"};
  if(["delivered","cancelled"].includes(job.status))throw Error("งานที่ปิดแล้วไม่สามารถเปลี่ยนลูกค้าได้");
  const at=new Date(Math.max(Date.now(),Date.parse(job.updated_at)+1)).toISOString();
  const audit={id:crypto.randomUUID(),at,kind:"job_customer_changed",actor_id:owner,actor_role:"owner",visibility:"internal",message:"เปลี่ยนลูกค้าของงาน: "+job.customer_name+" → "+customer.display_name,evidence:[],before:{customer_id:job.customer_id,customer_name:job.customer_name,conversation_ref:job.conversation_ref},after:{customer_id:customer.id,customer_name:customer.display_name,conversation_ref:null}};
  const {data,error}=await db.from("synapse_test_jobs").update({customer_id:customer.id,customer_name:customer.display_name,conversation_ref:null,events:[...job.events,audit],updated_at:at}).eq("owner_user_id",owner).eq("id",id).eq("updated_at",expected).select(columns).maybeSingle();
  if(error)throw Error("เปลี่ยนลูกค้าไม่ได้");if(!data)return conflict(await getOwnerJob(owner,id));
  return {outcome:"updated" as const,job:data as Job,message:"ผูกลูกค้าใหม่แล้ว ไม่ได้ส่งข้อความ"};
 }
 if(action==="create_job"){
  if(files.length)throw Error("สร้างงานจากฉบับร่างก่อนแล้วค่อยแนบรูป");
  const p=payload as Record<string,unknown>;
  if(p.request_id!==p.draft_request_id)throw Error("รหัสฉบับร่างไม่ตรง");
  const {data:messages,error}=await db.from("owner_assistant_messages").select("request_id,body").eq("owner_id",owner).eq("actor_id",owner).eq("conversation_id",p.conversation_id).eq("role","assistant").order("created_at",{ascending:false}).limit(100);
  if(error)throw Error("ตรวจฉบับร่างไม่ได้");
  const latest=(messages??[]).find(m=>parseProductionDraftText(m.body));
  const draft=latest&&parseProductionDraftText(latest.body);
  if(!latest||latest.request_id!==p.draft_request_id||!draft||productionNarrative(draft)!==p.narrative||productionTotals(draft).total!==p.quantity)throw Error("ฉบับร่างเปลี่ยนแล้วหรือยอดไม่ตรง กรุณาตรวจและยืนยันใหม่");
  const {data,error:write}=await db.rpc("owner_create_direct_job",{p_owner:owner,p_payload:payload});
  if(write)throw Error("สร้างงานไม่ได้: ตรวจสอบฉบับร่างและลูกค้า");const result=data as JobMutationResult;
  if(!result||!["updated","already_current","conflict"].includes(result.outcome)||!result.job)throw Error("ไม่สามารถตรวจผลสร้างงาน");
  return {...result,message:mutationMessage(result)};
 }
 if(action==="set_job_photo"){
  const id=payload.id!,expected=payload.expected_updated_at!,job=await getOwnerJob(owner,id),p=payload as Record<string,unknown>,source=String(p.source);
  const conflict=(j:Job)=>({outcome:"conflict" as const,job:j,reason:"stale",message:"ข้อมูลภาพเปลี่ยนแล้ว กรุณาตรวจสอบและยืนยันใหม่"});
  if(job.updated_at!==expected)return conflict(job);
  const current=jobPhoto(job);
  if(source==="clear"&&files.length)throw Error("ไม่ต้องแนบไฟล์เมื่อนำรูปออก");
  if(source==="clear"&&!current||source==="catalog"&&current?.source==="catalog"&&current.image_id===p.image_id&&current.product_id===p.product_id)return {outcome:"already_current" as const,job,message:"รูปงานตรงกับข้อมูลเดิม ไม่บันทึกซ้ำ"};
  let image:File|undefined;
  if(source==="catalog"){
   if(files.length)throw Error("เลือกภาพเพียงแหล่งเดียว");
   const choices=await jobCatalogPhotoChoices(owner),choice=choices.find(c=>c.product_id===p.product_id&&c.image_id===p.image_id);
   if(!choice)throw Error("ไม่พบรูปในสินค้าของร้านนี้");
   const {data,error}=await db.storage.from(catalogImageBucket).download(`${owner}/make-to-order/${choice.image_id}/display.webp`);
   if(error||!data)throw Error("โหลดรูปแค็ตตาล็อกไม่ได้");
   image=new File([data],choice.code+"-job.webp",{type:"image/webp"});
  }else if(source==="upload"){if(files.length!==1)throw Error("กรุณาเลือกรูป 1 รูป");image=files[0];}
  const meta=image?await inspectEvidenceFile(image):null;
  if(meta&&!meta.content_type.startsWith("image/"))throw Error("รูปสินค้าใช้ JPG, PNG หรือ WebP เท่านั้น");
  const at=new Date(Math.max(Date.now(),Date.parse(job.updated_at)+1)).toISOString();
  const hold=image?await reserveStorage(owner,[image]):null;
  let file:EvidenceFile|undefined,path:string|undefined;
  try{
   if(image&&meta&&hold){file={...meta,id:crypto.randomUUID()};path=evidenceObjectPath(owner,id,file.id);const {error}=await hold.db.storage.from(jobEvidenceBucket).upload(path,image,{contentType:file.content_type,upsert:false});if(error)throw Error("อัปโหลดรูปงานไม่ได้");}
   const audit={id:crypto.randomUUID(),at,kind:"job_photo_changed",actor_id:owner,actor_role:"owner",visibility:"internal",message:source==="clear"?"นำรูปสินค้าออกจากงาน":"เปลี่ยนรูปสินค้าของงาน",evidence:file?[{file}]:[],before:{photo:current?.file.id??null},after:{source,product_id:p.product_id??null,image_id:p.image_id??null}};
   const {data,error}=await db.from("synapse_test_jobs").update({events:[...job.events,audit],updated_at:at}).eq("owner_user_id",owner).eq("id",id).eq("updated_at",expected).select(columns).maybeSingle();
   if(error)throw Error("บันทึกรูปงานไม่ได้");
   if(!data){if(path&&hold)await hold.db.storage.from(jobEvidenceBucket).remove([path]);return conflict(await getOwnerJob(owner,id));}
   return {outcome:"updated" as const,job:data as Job,message:"บันทึกรูปสินค้าเฉพาะงานแล้ว"};
  }catch(e){if(path&&file&&hold){try{const current=await getOwnerJob(owner,id);if(!current.events.some(ev=>ev.evidence.some(x=>"file" in x&&x.file.id===file!.id)))await hold.db.storage.from(jobEvidenceBucket).remove([path]);}catch{/* conservative */}}throw e;}finally{if(hold)await hold.release();}
 }
 if(action==="edit_workflow"){
  if(files.length)throw Error("ไม่รองรับไฟล์ในโฟลว์งาน");
  const id=payload.id!,expected=payload.expected_updated_at!,job=await getOwnerJob(owner,id);
  const conflict=(j:Job)=>({outcome:"conflict" as const,job:j,reason:"stale",message:"ข้อมูลเปลี่ยนระหว่างแก้โฟลว์ กรุณาตรวจสอบและยืนยันใหม่"});
  if(job.updated_at!==expected)return conflict(job);
  const {steps,changed}=applyWorkflow(job,payload.workflow as WorkflowRow[]);
  if(!changed)return {outcome:"already_current" as const,job,reason:"workflow_unchanged",message:"โฟลว์ตรงกับข้อมูลเดิม ไม่บันทึกซ้ำ"};
  const at=new Date(Math.max(Date.now(),Date.parse(job.updated_at)+1)).toISOString();
  const audit={id:crypto.randomUUID(),at,kind:"workflow_changed",actor_id:owner,actor_role:"owner",visibility:"internal",message:"ปรับโฟลว์งาน",evidence:[],before:{workflow:workflowRows(job)},after:{workflow:workflowRows({...job,steps})}};
  const {data,error}=await db.from("synapse_test_jobs").update({steps,events:[...job.events,audit],updated_at:at}).eq("owner_user_id",owner).eq("id",id).eq("updated_at",expected).select(columns).maybeSingle();
  if(error)throw Error("บันทึกโฟลว์ไม่ได้");if(!data)return conflict(await getOwnerJob(owner,id));
  return {outcome:"updated" as const,job:data as Job,message:"บันทึกโฟลว์งานแล้ว"};
 }
 if(action==="set_step_done"&&"step_id" in payload){const j=await getOwnerJob(owner,payload.id!);if(j.steps.find(s=>s.id===payload.step_id)?.skipped)throw Error("เปิดใช้ขั้นตอนที่ข้ามก่อนบันทึกสถานะ");}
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
