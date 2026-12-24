import {getTestOwner} from "@/lib/line/test-owner";
import {testServer} from "@/lib/ai/test-server";
import {getOwnerJob} from "@/lib/owner-jobs-server";
import {evidenceObjectPath,jobEvidenceBucket} from "@/lib/owner-job-evidence";
export const dynamic="force-dynamic";
export async function GET(req:Request){
 const ctx=await getTestOwner(),db=testServer();if(!ctx||!db)return new Response(null,{status:403});
 const query=new URL(req.url).searchParams,id=query.get("job")||"",fileId=query.get("file")||"";
 try{
  const path=evidenceObjectPath(ctx.owner,id,fileId),job=await getOwnerJob(ctx.owner,id);
  const file=[...job.events,...job.payments].flatMap(r=>r.evidence).find(x=>"file" in x&&x.file.id===fileId);
  if(!file||!("file" in file))return new Response(null,{status:404});
  const {data,error}=await db.storage.from(jobEvidenceBucket).download(path);if(error||!data)return new Response(null,{status:404});
  // Only a verified raster job-photo event may be rendered inline; ordinary evidence remains download-only.
  if(query.get("photo")==="1"&&job.events.some(e=>e.kind==="job_photo_changed"&&e.evidence.some(a=>"file" in a&&a.file.id===fileId))&&["image/jpeg","image/png","image/webp"].includes(file.file.content_type))return new Response(data,{headers:{"Cache-Control":"private,no-store","Content-Type":file.file.content_type,"X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'"}});
  // Download only. Never render arbitrary PDF or image content inline on the Owner origin.
  return new Response(data,{headers:{"Cache-Control":"private,no-store","Content-Type":"application/octet-stream","Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(file.file.name).replace(/['()*]/g,c=>"%"+c.charCodeAt(0).toString(16)),"X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'"}});
 }catch{return new Response(null,{status:404});}
}
