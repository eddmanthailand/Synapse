import {reserveStorage,quotaErrorResponse} from "@/lib/owner-storage";
import {jpegDimensions} from "@/lib/catalog/jpeg";
import { createClient,hasSupabaseConfig } from "@/lib/supabase/server";
import { readSandboxTemplate } from "@/lib/business-template-sandbox";
import { catalogImageBucket } from "@/lib/catalog-media";
import { isLogoId,isLogoMime,logoError,logoSizeFor,matchesLogoMagic,maxLogoBytes,validLogoDimensions,webpDimensions,type LogoAsset } from "@/lib/business-logo";
export const dynamic="force-dynamic";
async function context(request:Request){
 if(!hasSupabaseConfig()||!process.env.SUPER_ADMIN_EMAIL)return null;
 const client=await createClient();const {data,error}=await client.auth.getUser();
 if(error||!data.user||data.user.email?.trim().toLowerCase()!==process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase())return null;
 const template=readSandboxTemplate(request.url);if(!template)return null;
 return {client,owner:data.user.id,template};
}
export async function GET(request:Request){
 const ctx=await context(request);if(!ctx)return new Response(null,{status:403});
 const url=new URL(request.url),id=url.searchParams.get("id"),variant=url.searchParams.get("variant");
 if(!isLogoId(id)||(variant!=="small"&&variant!=="display"))return new Response(null,{status:400});
 // Staged and saved images can only be read by the same authenticated sandbox admin and template.
 const {data,error}=await ctx.client.storage.from(catalogImageBucket).download(`${ctx.owner}/${ctx.template}/${id}/${variant}.webp`);
 return error||!data?new Response(null,{status:404}):new Response(data,{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
export async function POST(request:Request){
 const ctx=await context(request);if(!ctx)return Response.json({error:"ไม่มีสิทธิ์ใช้งาน"},{status:403});
 let form:FormData;try{form=await request.formData()}catch{return Response.json({error:"ข้อมูลรูปไม่ถูกต้อง"},{status:400})}
 const original=form.get("original"),small=form.get("small"),display=form.get("display"),line=form.get("line"),width=Number(form.get("width")),height=Number(form.get("height"));
 if(!(original instanceof File)||!(small instanceof File)||!(display instanceof File)||!isLogoMime(original.type)||small.type!=="image/webp"||display.type!=="image/webp"||!validLogoDimensions(width,height)||[original,small,display].some(f=>!f.size||f.size>maxLogoBytes)||!matchesLogoMagic(new Uint8Array(await original.arrayBuffer()),original.type))return Response.json({error:logoError},{status:400});
 for(const [file,max] of [[small,160],[display,960]] as const){const actual=webpDimensions(new Uint8Array(await file.arrayBuffer())),expected=logoSizeFor(width,height,max);if(!actual||actual.width!==expected.width||actual.height!==expected.height)return Response.json({error:"ขนาดรูป WebP ไม่ตรงตามกำหนด"},{status:400})}
 if(line!==null){if(!(line instanceof File)||line.type!=="image/jpeg"||line.size>1024*1024*2||!line.size)return Response.json({error:"รูป LINE ไม่ถูกต้อง"},{status:400});const dimensions=jpegDimensions(new Uint8Array(await line.arrayBuffer())),expected=logoSizeFor(width,height,960);if(!dimensions||dimensions.width!==expected.width||dimensions.height!==expected.height)return Response.json({error:"ขนาดภาพ LINE ไม่ถูกต้อง"},{status:400});}
 let reservation;try{reservation=await reserveStorage(ctx.owner,[original,small,display,...(line instanceof File?[line]:[])]);}catch(e){return quotaErrorResponse(e);}
 const paths:string[]=[];
 try{
 const asset:LogoAsset={id:crypto.randomUUID(),originalMime:original.type,width,height,...(line instanceof File?{lineReady:true}:{})};
 const prefix=`${ctx.owner}/${ctx.template}/${asset.id}/`;
 for(const [name,file,type] of [["original",original,original.type==="image/svg+xml"?"application/octet-stream":original.type],["small.webp",small,"image/webp"],["display.webp",display,"image/webp"],...(line instanceof File?[["line.jpg",line,"image/jpeg"] as const]:[])] as const){
  const path=prefix+name;paths.push(path);const {error}=await reservation.db.storage.from(catalogImageBucket).upload(path,file,{contentType:type,upsert:false,cacheControl:"0"});
  if(error)throw Error("upload failed");
 }
 return Response.json({asset});
 }catch{
  if(paths.length)try{await reservation.db.storage.from(catalogImageBucket).remove(paths)}catch{/* objects remain counted if cleanup fails */}
  return Response.json({error:"อัปโหลดรูปไม่สำเร็จ"},{status:500});
 }finally{await reservation.release()}
}
