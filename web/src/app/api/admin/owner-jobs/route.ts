import {getTestOwner} from "@/lib/line/test-owner";
import {parseJobFilters} from "@/lib/owner-jobs";
import {searchOwnerJobs,applyConfirmedOwnerJobAction} from "@/lib/owner-jobs-server";
export const dynamic="force-dynamic";
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){const ctx=await getTestOwner();if(!ctx)return response({error:"ไม่มีสิทธิ์"},403);try{return response(await searchOwnerJobs(ctx.owner,parseJobFilters(new URL(req.url).searchParams)));}catch(e){return response({error:e instanceof Error?e.message:"อ่านงานไม่ได้"},503);}}
export async function POST(req:Request){const ctx=await getTestOwner();if(!ctx||req.headers.get("origin")!==new URL(req.url).origin)return response({error:"ไม่มีสิทธิ์"},403);try{
 if(req.headers.get("content-type")?.startsWith("multipart/form-data")){
  const length=Number(req.headers.get("content-length")||0);if(length>21_000_000)return response({error:"ขนาดไฟล์รวมเกินกำหนด"},413);
  const form=await req.formData(),input=form.get("input"),files=form.getAll("files");if(typeof input!=="string"||input.length>50_000||files.some(f=>typeof f==="string")||files.reduce((n,f)=>n+(typeof f==="string"?0:f.size),0)>20_000_000)return response({error:"ข้อมูลไฟล์ไม่ถูกต้อง"},400);
  const result=await applyConfirmedOwnerJobAction(ctx.owner,JSON.parse(input),files as File[]);return response({...result,...(result.outcome==="conflict"?{error:result.message}:{})},result.outcome==="conflict"?409:200);
 }
 const result=await applyConfirmedOwnerJobAction(ctx.owner,await req.json());return response({...result,...(result.outcome==="conflict"?{error:result.message}:{})},result.outcome==="conflict"?409:200);
 }catch(e){return response({error:e instanceof Error?e.message:"บันทึกงานไม่ได้"},400);}}
