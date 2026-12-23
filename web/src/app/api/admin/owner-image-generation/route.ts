import {getTestOwner} from "@/lib/line/test-owner";
import {testServer} from "@/lib/ai/test-server";
import {reserveStorage} from "@/lib/owner-storage";
import {isModelSlug} from "@/lib/ai/image-model-catalog";
import {imageBucket,imageMaxBytes,isSafePng,parseImageUsage} from "@/lib/owner-image-generation";
import {inspectEvidenceFile} from "@/lib/owner-job-evidence";
export const dynamic="force-dynamic";
const noStore={"Cache-Control":"private,no-store"};
const response=(data:unknown,status=200)=>Response.json(data,{status,headers:noStore});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function GET(req:Request){
 const ctx=await getTestOwner(),db=testServer();if(!ctx||!db)return response({error:"ไม่มีสิทธิ์"},403);
 const id=new URL(req.url).searchParams.get("id");
 if(id){
  if(!uuid.test(id))return response({error:"รหัสไม่ถูกต้อง"},400);
  const row=await db.from("owner_image_work").select("result_ready").eq("owner_id",ctx.owner).eq("request_id",id).maybeSingle();
  if(!row.data?.result_ready)return new Response(null,{status:404});
  const {data,error}=await db.storage.from(imageBucket).download(ctx.owner+"/"+id+"/result.png");
  return error||!data?new Response(null,{status:404}):new Response(data,{headers:{...noStore,"Content-Type":"image/png","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'",...(new URL(req.url).searchParams.has("download")?{"Content-Disposition":"attachment; filename=generated.png"}:{})}});
 }
 const [setting,history]=await Promise.all([db.from("platform_ai_model_settings").select("model_id,markup_multiplier").eq("profile","owner_image_generation").maybeSingle(),db.from("owner_image_work").select("request_id,prompt,model,prior_id,result_ready,created_at").eq("owner_id",ctx.owner).order("created_at",{ascending:false}).limit(30)]);
 if(setting.error||history.error)return response({error:"ระบบสร้างภาพยังไม่พร้อม"},503);
 return response({model:setting.data?.model_id||null,history:history.data});
}
export async function POST(req:Request){
 const ctx=await getTestOwner(),db=testServer(),key=process.env.OPENROUTER_API_KEY;
 if(!ctx||!db||req.headers.get("origin")!==new URL(req.url).origin)return response({error:"ไม่มีสิทธิ์"},403);
 if(!key)return response({error:"ยังไม่ได้เชื่อม AI"},503);
 let form:FormData;try{if(Number(req.headers.get("content-length")||0)>12_000_000)return response({error:"ไฟล์ใหญ่เกินกำหนด"},413);form=await req.formData();}catch{return response({error:"ข้อมูลไม่ถูกต้อง"},400);}
 const id=String(form.get("requestId")||""),prompt=String(form.get("prompt")||"").trim(),prior=String(form.get("prior")||""),budget=Number(form.get("budget")),files=form.getAll("references").filter((x):x is File=>x instanceof File&&x.size>0);
 if(form.get("confirmed")!=="true"||!uuid.test(id)||!prompt||prompt.length>4000||(prior&&!uuid.test(prior))||!Number.isInteger(budget)||budget<1||budget>100||files.length+(prior?1:0)>3||files.reduce((n,f)=>n+f.size,0)>8_000_000)return response({error:"กรุณายืนยันคำขอและวงเงิน 1–100 บาท"},400);
 const setting=await db.from("platform_ai_model_settings").select("model_id,markup_multiplier").eq("profile","owner_image_generation").maybeSingle();
 const model=setting.data?.model_id,markup=setting.data?.markup_multiplier;
 if(!isModelSlug(model)||!Number.isFinite(Number(markup))||Number(markup)<1)return response({error:"ตั้งค่าโมเดลภาพและ Markup ก่อน"},409);
 const requested=Object.fromEntries(["quality","aspect_ratio","background"].flatMap(k=>{const v=form.get(k);return typeof v==="string"&&v?[ [k,v] ]:[];}));
 const allowed:Record<string,string[]>={quality:["low","medium","high","xhigh","max","auto"],aspect_ratio:["1:1","4:3","3:4","16:9","9:16","3:2","2:3","4:5","5:4"],background:["auto","transparent","opaque"]};
 if(Object.entries(requested).some(([k,v])=>!allowed[k].includes(v)))return response({error:"ตัวเลือกภาพไม่ถูกต้อง"},400);
 const refs:{type:"image_url";image_url:{url:string}}[]=[];let previousPrompt="",editState:unknown=null;
 try{
  if(prior){
   const row=await db.from("owner_image_work").select("prompt,model,result_ready,edit_state").eq("owner_id",ctx.owner).eq("request_id",prior).maybeSingle();if(!row.data?.result_ready)throw Error("ไม่พบภาพก่อนหน้า");
   const source=await db.storage.from(imageBucket).download(ctx.owner+"/"+prior+"/result.png");if(!source.data)throw Error("อ่านภาพก่อนหน้าไม่ได้");
   const bytes=Buffer.from(await source.data.arrayBuffer());if(!isSafePng(bytes))throw Error("ภาพก่อนหน้าไม่ถูกต้อง");refs.push({type:"image_url",image_url:{url:"data:image/png;base64,"+bytes.toString("base64")}});previousPrompt=row.data.prompt;if(row.data.model===model)editState=row.data.edit_state;
  }
  const types:string[]=[];for(const f of files){if(f.size>imageMaxBytes)throw Error("ไฟล์อ้างอิงใหญ่เกินกำหนด");const meta=await inspectEvidenceFile(f);if(!meta.content_type.startsWith("image/"))throw Error("ใช้เฉพาะรูป JPG PNG WebP");types.push(meta.content_type);refs.push({type:"image_url",image_url:{url:"data:"+meta.content_type+";base64,"+Buffer.from(await f.arrayBuffer()).toString("base64")}});}
  // Verify the selected model and a pinned endpoint advertise exact PNG and references.
  const catalog=await fetch("https://openrouter.ai/api/v1/images/models/"+model.split("/").map(encodeURIComponent).join("/")+"/endpoints",{headers:{Authorization:"Bearer "+key},signal:AbortSignal.timeout(10000),cache:"no-store"});
  if(!catalog.ok)throw Error("ตรวจความสามารถโมเดลไม่ได้");
  const details=await catalog.json();
  if(details.id!==model||!Array.isArray(details.endpoints))throw Error("ไม่พบโมเดลภาพ");
  const endpoint=details.endpoints.find((e:{provider_tag?:string;supported_parameters?:{output_format?:{values?:string[]};input_references?:{min?:number;max?:number};[key:string]:{values?:string[];min?:number;max?:number}|undefined};pricing?:unknown[]})=>{
   const p=e.supported_parameters;return !!e.provider_tag&&Array.isArray(e.pricing)&&e.pricing.length>0&&p?.output_format?.values?.includes("png")&&(!refs.length||((p.input_references?.max??0)>=refs.length&&(p.input_references?.min??0)<=refs.length))&&(!p.input_references?.min||refs.length>=p.input_references.min)&&Object.entries(requested).every(([k,v])=>p[k]?.values?.includes(v));
  });
  if(!endpoint)throw Error("โมเดลนี้ไม่รองรับ PNG จำนวนภาพอ้างอิง หรือตัวเลือกภาพที่เลือก");
  const hold=await reserveStorage(ctx.owner,[...files,new Blob([new Uint8Array(imageMaxBytes)])]);
  let reserved=false,called=false;
  try{
   const credit=await db.rpc("reserve_owner_image_credit",{p_owner:ctx.owner,p_request:id,p_model:model,p_markup:Number(markup),p_max_microthb:budget*1000000});
   if(credit.error||credit.data!=="reserved")throw Error("เครดิตไม่พอ หรือมีคำขอเดิมที่ต้องตรวจสอบ");
   reserved=true;
   const row=await db.from("owner_image_work").insert({owner_id:ctx.owner,request_id:id,prompt,model,prior_id:prior||null,reference_types:types});
   if(row.error)throw Error("บันทึกประวัติไม่ได้");
   for(let i=0;i<files.length;i++){const upload=await hold.db.storage.from(imageBucket).upload(ctx.owner+"/"+id+"/reference-"+i,files[i],{contentType:types[i],upsert:false});if(upload.error)throw Error("เก็บภาพอ้างอิงไม่ได้");}
   const p=endpoint.supported_parameters,body:Record<string,unknown>={model,prompt:previousPrompt?"ภาพก่อนหน้า: "+previousPrompt+"\nแก้ไขตามคำสั่งล่าสุด: "+prompt:prompt,output_format:"png",response_format:"b64_json",provider:{only:[endpoint.provider_tag],allow_fallbacks:false}};
   if(!requested.quality&&p.quality?.values?.includes("low"))body.quality="low";
   Object.assign(body,requested);
   if(p.size?.values?.includes("1024x1024")&&!requested.aspect_ratio)body.size="1024x1024";
   if(p.n&&(p.n.min??1)<=1&&(p.n.max??1)>=1)body.n=1;
   if(refs.length)body.input_references=refs;
   if(editState&&Array.isArray(editState)&&editState.length===1)body.image_edit_details=editState;
   called=true;
   const resultResponse=await fetch("https://openrouter.ai/api/v1/images",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(150000)});
   const result=resultResponse.ok?await resultResponse.json():null,usage=result?parseImageUsage(result,resultResponse.headers):null;
   const settlement=await db.rpc("settle_ai_credit_test",{p_owner:ctx.owner,p_request:id,p_generation:usage?.generation??null,p_provider:usage?.provider??null,p_input:usage?.input??null,p_output:usage?.output??null,p_cached:0,p_cost:usage?.cost??null,p_confirmed_no_charge:false});
   reserved=false;
   if(!usage||settlement.error||settlement.data!=="settled")throw Error("ยังตรวจสอบค่าใช้จ่ายไม่ได้หรือเกินวงเงิน ต้องตรวจยอดก่อนเรียกใหม่");
   const out=result?.data?.[0],b64=out?.b64_json;
   if(result.data.length!==1||typeof b64!=="string"||b64.length>Math.ceil(imageMaxBytes*4/3)+4||out.media_type&&out.media_type!=="image/png")throw Error("โมเดลไม่ได้ส่งภาพ PNG ที่รองรับ (ตรวจยอดเครดิตแล้ว)");
   const bytes=Buffer.from(b64,"base64");if(!isSafePng(bytes))throw Error("ข้อมูล PNG ไม่ถูกต้อง");
   const stored=await hold.db.storage.from(imageBucket).upload(ctx.owner+"/"+id+"/result.png",bytes,{contentType:"image/png",upsert:false});if(stored.error)throw Error("สร้างภาพแล้ว แต่เก็บไฟล์ไม่ได้");
   const state=Array.isArray(out.image_edit_details)&&out.image_edit_details.length===1&&JSON.stringify(out.image_edit_details).length<1000000?out.image_edit_details:null;
   const saved=await db.from("owner_image_work").update({result_ready:true,edit_state:state}).eq("owner_id",ctx.owner).eq("request_id",id);if(saved.error)throw Error("เก็บประวัติภาพไม่ได้");
   return response({id,model,cost:usage.cost});
  }catch(e){
   if(reserved)await db.rpc("settle_ai_credit_test",{p_owner:ctx.owner,p_request:id,p_generation:null,p_provider:null,p_input:null,p_output:null,p_cached:0,p_cost:called?null:0,p_confirmed_no_charge:!called});
   throw e;
  }finally{await hold.release();}
 }catch(e){return response({error:e instanceof Error?e.message:"สร้างภาพไม่ได้"},409);}
}
