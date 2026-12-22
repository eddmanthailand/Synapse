import {createHash} from "node:crypto";
import {catalogServer,publishedTestCatalog} from "@/lib/catalog/public-test";
import {resolveTestDestination} from "@/lib/line/test-account";
import {buildCatalogFlex} from "@/lib/line/catalog-flex";
export const dynamic="force-dynamic";
/** One-use, test-only schema verification; does not send a message or consume AI Credit. */
export async function POST(request:Request){
 const token=request.headers.get("x-synapse-test-run")??"";
 if(!/^[0-9a-f]{64}$/.test(token))return new Response("Forbidden",{status:403});
 const db=catalogServer(),owner=process.env.SYNAPSE_LINE_TEST_OWNER_ID,destination=await resolveTestDestination(),lineToken=process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN;
 if(!db||!owner||!destination||!lineToken)return new Response("Unavailable",{status:503});
 const now=new Date().toISOString(),hash=createHash("sha256").update(token).digest("hex");
 const {data:job,error}=await db.from("line_test_ai_run").update({claimed_at:now}).eq("token_hash",hash).eq("owner_id",owner).eq("destination",destination).is("claimed_at",null).gt("expires_at",now).select("line_message_id").maybeSingle();
 if(error||!job)return new Response("Forbidden",{status:403});
 const ctx=await publishedTestCatalog();if(!ctx||ctx.owner!==owner||ctx.catalog.products.length<3)return Response.json({error:"catalog unavailable"},{status:503});
 const thumbs=await db.from("line_test_catalog_thumbnail").select("asset_id").eq("owner_id",owner);
 const ready=new Set((thumbs.data??[]).map(t=>t.asset_id)),p=ctx.catalog.products[0];
 const cases=[
  {name:"overview",card:buildCatalogFlex(ctx.catalog,ready,"ขอดูสินค้าทั้งหมดครับ")},
  {name:"specific",card:buildCatalogFlex(ctx.catalog,ready,"ขอดูสินค้า "+p.code)},
  {name:"category",card:buildCatalogFlex(ctx.catalog,ready,"ขอดูประเภทที่เหมาะกับงานอีเวนต์",{mode:"products",productIds:ctx.catalog.products.map(p=>p.id)})}
 ];
 const results=await Promise.all(cases.map(async test=>{
  if(!test.card)return {name:test.name,status:0};
  try{
   const response=await fetch("https://api.line.me/v2/bot/message/validate/reply",{method:"POST",headers:{Authorization:"Bearer "+lineToken,"Content-Type":"application/json"},body:JSON.stringify({messages:[test.card]}),signal:AbortSignal.timeout(8000)});
   const contents=test.card.contents;
   return {name:test.name,status:response.status,bubbles:contents.type==="carousel"&&Array.isArray(contents.contents)?contents.contents.length:1,compact:contents.type==="carousel"&&Array.isArray(contents.contents)?contents.contents.every(x=>x.size==="kilo"):contents.size==="kilo"};
  }catch{return {name:test.name,status:0};}
 }));
 return Response.json({results},{headers:{"Cache-Control":"no-store"}});
}
