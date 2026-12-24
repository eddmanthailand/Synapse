import {testServer} from "@/lib/ai/test-server";
import {getTestOwner} from "@/lib/line/test-owner";
import {webChatOrigin} from "@/lib/web-chat/session";
import {customerJobStatusPath,customerStatusMessage,projectCustomerJobStatus,validStatusJobId} from "@/lib/customer-job-status";
export const dynamic="force-dynamic";
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
async function prepare(owner:string,id:string){
 const db=testServer();if(!db)return null;
 const row=await db.from("synapse_test_jobs").select("id,customer_id,job_number,status,due_date,updated_at").eq("owner_user_id",owner).eq("id",id).maybeSingle();
 if(row.error||!row.data)return null;
 const job=row.data,status=projectCustomerJobStatus(job);if(!status)return null;
 const identity=await db.from("synapse_test_customer_identities").select("identity_key").eq("owner_id",owner).eq("customer_id",job.customer_id).eq("channel","web");
 if(identity.error)return null;
 const verified=(identity.data??[]).filter(x=>validStatusJobId(x.identity_key));
 const web=verified.length===1?await db.from("web_chat_customers").select("id").eq("owner_id",owner).eq("id",verified[0].identity_key).maybeSingle():null;
 const webId=web&&!web.error&&web.data?web.data.id:null,url=webChatOrigin+customerJobStatusPath(id);
 return {db,job,webId,message:customerStatusMessage(status,url),url};
}
export async function GET(req:Request){
 const ctx=await getTestOwner();if(!ctx)return json({error:"ไม่มีสิทธิ์"},403);
 const id=new URL(req.url).searchParams.get("job");
 if(!validStatusJobId(id))return json({error:"ข้อมูลไม่ถูกต้อง"},400);
 const p=await prepare(ctx.owner,id);if(!p)return json({error:"ไม่พบงานที่เปิดให้ติดตาม"},404);
 return json({message:p.message,url:p.url,webReady:!!p.webId,version:p.job.updated_at,localOnly:webChatOrigin.startsWith("http://localhost")});
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return json({error:"คำขอไม่ถูกต้อง"},403);
 const ctx=await getTestOwner();if(!ctx)return json({error:"ไม่มีสิทธิ์"},403);
 if(webChatOrigin.startsWith("http://localhost"))return json({error:"ลิงก์ทดสอบเปิดจากเครื่องลูกค้าไม่ได้ ยังไม่ส่งข้อความ"},409);const b=await req.json().catch(()=>null);
 if(!b||b.confirmed!==true||!validStatusJobId(b.job)||!validStatusJobId(b.requestId)||typeof b.version!=="string")return json({error:"กรุณายืนยันการส่ง"},400);
 const p=await prepare(ctx.owner,b.job);if(!p||!p.webId)return json({error:"ไม่มี Web Chat ที่ยืนยันและเชื่อมกับลูกค้าคนนี้เพียงหนึ่งช่องทาง"},409);
 if(p.job.updated_at!==b.version)return json({error:"สถานะงานเปลี่ยนแล้ว กรุณาตรวจข้อความใหม่ก่อนส่ง"},409);
 // Only server-generated public status; never accept arbitrary client message text.
 const prior=await p.db.from("web_chat_messages").select("author,customer_id,body").eq("owner_id",ctx.owner).eq("id",b.requestId).maybeSingle();
 if(prior.error)return json({error:"ตรวจสอบรายการส่งไม่ได้"},503);
 if(prior.data)return prior.data.author==="owner"&&prior.data.customer_id===p.webId&&prior.data.body===p.message?json({ok:true,alreadySent:true}):json({error:"รายการส่งซ้ำไม่ตรงกัน"},409);
 const saved=await p.db.from("web_chat_messages").insert({id:b.requestId,owner_id:ctx.owner,customer_id:p.webId,author:"owner",sender_actor_id:ctx.owner,body:p.message});
 if(saved.error)return json({error:"ยังยืนยันการส่งไม่ได้ กรุณาตรวจประวัติข้อความก่อนลองใหม่"},503);
 return json({ok:true});
}