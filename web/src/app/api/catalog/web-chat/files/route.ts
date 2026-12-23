import {NextRequest,NextResponse} from "next/server";
import {webContext,customer} from "@/lib/web-chat/session";
import {webMessage} from "@/lib/web-chat/validation";
import {filePath,webChatFileBucket,allowedMime,maxFiles,maxFileSize,maxTotalSize,safeName,fileDownload,visionEligible} from "@/lib/web-chat/attachments";
import {reserveStorage,quotaErrorResponse} from "@/lib/owner-storage";
import {testCatalogOrigin} from "@/lib/catalog/public-url";
import {webReply} from "@/lib/web-chat/reply";
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private,no-store"}});
export async function GET(request:NextRequest){
 const ctx=await webContext();if(!ctx)return json({error:"unavailable"},503);
 const user=await customer(ctx);if(!user)return json({error:"login_required"},401);
 const id=request.nextUrl.searchParams.get("id");if(!id)return json({error:"invalid"},400);
 const lookup=await ctx.db.from("web_chat_attachments").select("id,name,message_id").eq("owner_id",ctx.owner).eq("customer_id",user.id).eq("id",id).maybeSingle();
 if(lookup.error||!lookup.data)return json({error:"not found"},404);
 const {data,error}=await ctx.db.storage.from(webChatFileBucket).download(filePath(ctx.owner,user.id,lookup.data.message_id,id));
 return error||!data?json({error:"not found"},404):fileDownload(data,lookup.data.name);
}
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==testCatalogOrigin)return json({error:"origin"},403);
 const ctx=await webContext();if(!ctx)return json({error:"unavailable"},503);
 const user=await customer(ctx);if(!user)return json({error:"login_required"},401);
 // Reject unknown/oversize body before multipart parsing.
 const length=Number(request.headers.get("content-length"));
 if(!Number.isSafeInteger(length)||length<=0||length>maxTotalSize+100_000)return json({error:"ขนาดไฟล์รวมไม่เกิน 6 MB"},413);
 const form=await request.formData().catch(()=>null);if(!form)return json({error:"invalid"},400);
 const body=String(form.get("body")||"").trim()||"แนบไฟล์สำหรับให้ร้านตรวจสอบ";
 const input=webMessage({id:form.get("id"),body});
 const files=form.getAll("files");
 if(!input||!files.length||files.length>maxFiles||files.some(f=>!(f instanceof File)))return json({error:"ไฟล์ไม่ถูกต้อง"},400);
 const typed=files as File[];
 if(typed.some(f=>!f.size||f.size>maxFileSize)||typed.reduce((n,f)=>n+f.size,0)>maxTotalSize)return json({error:"ขนาดไฟล์เกินกำหนด"},413);
 const prior=await ctx.db.from("web_chat_messages").select("customer_id,author,body").eq("owner_id",ctx.owner).eq("id",input.id).maybeSingle();
 if(prior.error)return json({error:"unavailable"},503);
 if(prior.data)return prior.data.customer_id===user.id&&prior.data.author==="customer"&&prior.data.body===input.body?json({ok:true}):json({error:"conflict"},409);
 // Cheap read-only preflight avoids temporary uploads from already-limited clients.
 const since=(ms:number)=>new Date(Date.now()-ms).toISOString();
 const [daily,minute]=await Promise.all([
  ctx.db.from("web_chat_messages").select("id",{count:"exact",head:true}).eq("owner_id",ctx.owner).eq("author","customer").gt("created_at",since(86400000)),
  ctx.db.from("web_chat_messages").select("id",{count:"exact",head:true}).eq("owner_id",ctx.owner).eq("customer_id",user.id).eq("author","customer").gt("created_at",since(60000)),
 ]);
 if(daily.error||minute.error)return json({error:"unavailable"},503);
 if((daily.count??0)>=150||(minute.count??0)>=3)return json({error:"ส่งข้อความบ่อยเกินไป"},429);
 const list=[];
 for(const file of typed){
  if(!allowedMime(new Uint8Array(await file.arrayBuffer()),file.type))return json({error:"รองรับเฉพาะไฟล์ PDF, PNG และ JPEG"},400);
  list.push({file,id:crypto.randomUUID(),name:safeName(file.name),mime:file.type,size:file.size});
 }
 let reservation;
 try{reservation=await reserveStorage(ctx.owner,typed);}catch(error){return quotaErrorResponse(error);}
 const uploaded:string[]=[];
 let ambiguous=false;
 try{
  for(const f of list){
   const path=filePath(ctx.owner,user.id,input.id,f.id);
   const result=await ctx.db.storage.from(webChatFileBucket).upload(path,f.file,{contentType:f.mime,upsert:false});
   if(result.error){uploaded.push(path);throw Error("upload");}uploaded.push(path);
  }
  const result=await ctx.db.rpc("web_chat_accept_files",{p_owner:ctx.owner,p_customer:user.id,p_id:input.id,p_body:input.body,p_files:list.map(({id,name,mime,size})=>({id,name,mime,size}))});
  if(result.error){ambiguous=true;return json({error:"ยังยืนยันการส่งไม่ได้ กรุณาตรวจประวัติ"},503);}
  if(result.data!=="accepted"){
   await ctx.db.storage.from(webChatFileBucket).remove(uploaded);uploaded.length=0;
   if(result.data==="duplicate"){
    const existing=await ctx.db.from("web_chat_messages").select("customer_id,author,body").eq("owner_id",ctx.owner).eq("id",input.id).maybeSingle();
    return existing.data&&existing.data.customer_id===user.id&&existing.data.author==="customer"&&existing.data.body===input.body?json({ok:true}):json({error:"conflict"},409);
   }
   return json({error:"ส่งข้อความบ่อยเกินไป"},429);
  }
  ambiguous=true; // metadata committed; never remove referenced objects
  let image:string|undefined;
  if(typed.length===1&&!user.waiting){const bytes=new Uint8Array(await typed[0].arrayBuffer());if(visionEligible(bytes,typed[0].type))image="data:"+typed[0].type+";base64,"+Buffer.from(bytes).toString("base64");}
  try{await webReply(ctx,user.id,input.id,input.body,user.waiting,true,image);}catch{await ctx.db.from("web_chat_customers").update({waiting:true}).eq("owner_id",ctx.owner).eq("id",user.id);}
  return json({ok:true});
 }catch{return json({error:"ส่งไฟล์ไม่สำเร็จ"},503);}
 finally{
  if(!ambiguous&&uploaded.length)await ctx.db.storage.from(webChatFileBucket).remove(uploaded).catch(()=>undefined);
  await reservation.release();
 }
}
