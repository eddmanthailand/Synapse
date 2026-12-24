import {recordAssistantReceipt} from "@/lib/owner-assistant-delivery";
import {testServer} from "@/lib/ai/test-server";
import {getTestOwner} from "@/lib/line/test-owner";
import {parseJobFilters} from "@/lib/owner-jobs";
import {searchOwnerJobs,jobCatalogPhotoChoices,applyConfirmedOwnerJobAction} from "@/lib/owner-jobs-server";
export const dynamic="force-dynamic";
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){const ctx=await getTestOwner();if(!ctx)return response({error:"ไม่มีสิทธิ์"},403);try{const q=new URL(req.url).searchParams;if(q.get("photo_choices")==="true")return response({choices:await jobCatalogPhotoChoices(ctx.owner)});return response(await searchOwnerJobs(ctx.owner,parseJobFilters(q)));}catch(e){return response({error:e instanceof Error?e.message:"อ่านงานไม่ได้"},503);}}
async function jobResponse(owner:string,input:unknown,result:Awaited<ReturnType<typeof applyConfirmedOwnerJobAction>>){const requestId=(input as {sourceRequestId?:unknown})?.sourceRequestId,db=testServer();const receiptSaved=result.outcome!=="conflict"&&db&&typeof requestId==="string"&&/^[a-f0-9-]{36}$/i.test(requestId)?await recordAssistantReceipt(db,owner,requestId,"บันทึกแล้ว: "+(result.outcome==="already_current"?"สถานะเดิมตรงกัน ไม่บันทึกซ้ำ":"จัดการงาน")+" · "+result.job.customer_name):undefined;return response({...result,receiptSaved,...(result.outcome==="conflict"?{error:result.message}:{})},result.outcome==="conflict"?409:200);}
export async function POST(req:Request){const ctx=await getTestOwner();if(!ctx||req.headers.get("origin")!==new URL(req.url).origin)return response({error:"ไม่มีสิทธิ์"},403);try{
 if(req.headers.get("content-type")?.startsWith("multipart/form-data")){
  const length=Number(req.headers.get("content-length")||0);if(length>21_000_000)return response({error:"ขนาดไฟล์รวมเกินกำหนด"},413);
  const form=await req.formData(),input=form.get("input"),files=form.getAll("files");if(typeof input!=="string"||input.length>50_000||files.some(f=>typeof f==="string")||files.reduce((n,f)=>n+(typeof f==="string"?0:f.size),0)>20_000_000)return response({error:"ข้อมูลไฟล์ไม่ถูกต้อง"},400);
  const payload=JSON.parse(input),result=await applyConfirmedOwnerJobAction(ctx.owner,payload,files as File[]);return await jobResponse(ctx.owner,payload,result);
 }
 const payload=await req.json(),result=await applyConfirmedOwnerJobAction(ctx.owner,payload);return await jobResponse(ctx.owner,payload,result);
 }catch(e){return response({error:e instanceof Error?e.message:"บันทึกงานไม่ได้"},400);}}
