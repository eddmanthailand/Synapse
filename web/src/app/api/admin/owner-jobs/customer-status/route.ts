import {randomUUID} from "node:crypto";
import {testServer} from "@/lib/ai/test-server";
import {getTestOwner} from "@/lib/line/test-owner";
import {webChatOrigin} from "@/lib/web-chat/session";
import {customerJobStatusPath,customerStatusMessage,projectCustomerJobStatus,validStatusJobId} from "@/lib/customer-job-status";
import {makeStatusShareToken,readStatusShareToken} from "@/lib/customer-job-share-token";
export const dynamic="force-dynamic";
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
 const ctx=await getTestOwner(),db=testServer(),secret=process.env.SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY;if(!ctx||!db||!secret)return json({error:"ไม่มีสิทธิ์"},403);
 const id=new URL(req.url).searchParams.get("job");
 if(!validStatusJobId(id))return json({error:"ข้อมูลไม่ถูกต้อง"},400);
 const row=await db.rpc("owner_job_status_share_preview",{p_owner:ctx.owner,p_job:id});
 if(row.error)return json({error:"ตรวจสอบสถานะไม่ได้"},503);
 const job=row.data,status=job?projectCustomerJobStatus(job):null;
 if(!job||!status)return json({error:"ไม่พบงานที่เปิดให้ติดตาม"},404);
 const url=webChatOrigin+customerJobStatusPath(id),message=customerStatusMessage(status,url);
 const localOnly=webChatOrigin.startsWith("http://localhost"),webReady=validStatusJobId(job.recipient_id)&&validStatusJobId(job.customer_id);
 const preview=webReady&&!localOnly?makeStatusShareToken({owner:ctx.owner,job:id,customer:job.customer_id,recipient:job.recipient_id,version:job.updated_at,message},randomUUID(),secret):null;
 return json({message,url,webReady,preview,localOnly});
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return json({error:"คำขอไม่ถูกต้อง"},403);
 const ctx=await getTestOwner(),db=testServer(),secret=process.env.SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY;if(!ctx||!db||!secret)return json({error:"ไม่มีสิทธิ์"},403);
 if(webChatOrigin.startsWith("http://localhost"))return json({error:"ลิงก์ทดสอบเปิดจากเครื่องลูกค้าไม่ได้ ยังไม่ส่งข้อความ"},409);
 const b=await req.json().catch(()=>null);
 if(!b||b.confirmed!==true)return json({error:"กรุณายืนยันการส่ง"},400);
 const checked=readStatusShareToken(b.token,ctx.owner,secret);
 if(!checked)return json({error:"ข้อมูลยืนยันไม่ถูกต้อง กรุณาตรวจข้อความใหม่"},409);
 const c=checked.claims;
 const result=await db.rpc("owner_job_status_share_send",{p_owner:ctx.owner,p_request:c.requestId,p_job:c.job,p_customer:c.customer,p_recipient:c.recipient,p_version:c.version,p_body:c.message,p_allow_new:checked.allowNew});
 if(result.error)return json({error:"ยังยืนยันการส่งไม่ได้ กรุณาตรวจประวัติข้อความก่อนลองใหม่"},503);
 if(result.data==="sent"||result.data==="already_sent")return json({ok:true,alreadySent:result.data==="already_sent"});
 if(result.data==="expired")return json({error:"การยืนยันหมดอายุ กรุณาเปิดดูข้อความและยืนยันใหม่"},409);
 if(result.data==="stale"||result.data==="stale_recipient")return json({error:"สถานะงานหรือช่องทางลูกค้าเปลี่ยนแล้ว กรุณาตรวจข้อความใหม่ก่อนส่ง"},409);
 return json({error:"รายการส่งซ้ำไม่ตรงกัน กรุณาตรวจข้อความใหม่"},409);
}
