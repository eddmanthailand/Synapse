import {createClient,hasSupabaseConfig} from "@/lib/supabase/server";
import {catalogServer} from "@/lib/catalog/public-test";
import {NextRequest,NextResponse} from "next/server";
import {testCatalogOrigin} from "@/lib/catalog/public-url";
const response=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private,no-store"}});
async function context(){
 if(!hasSupabaseConfig()||!process.env.SUPER_ADMIN_EMAIL)return null;
 const client=await createClient(),{data,error}=await client.auth.getUser(),owner=process.env.SYNAPSE_LINE_TEST_OWNER_ID,db=catalogServer();
 return !error&&owner&&data.user?.id===owner&&data.user.email?.trim().toLowerCase()===process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase()&&db?{db,owner}:null;
}
export async function GET(request:NextRequest){
 const ctx=await context();if(!ctx)return response({error:"unauthorized"},403);
 const id=request.nextUrl.searchParams.get("customer");
 if(id){
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))return response({error:"invalid customer"},400);
  const [result,meta]=await Promise.all([
   ctx.db.from("web_chat_messages").select("id,author,body,created_at").eq("owner_id",ctx.owner).eq("customer_id",id).order("created_at",{ascending:false}).limit(150),
   ctx.db.from("web_chat_customers").select("id,display_name,waiting,created_at").eq("owner_id",ctx.owner).eq("id",id).maybeSingle(),
  ]);
  return result.error||meta.error?response({error:"unavailable"},503):!meta.data?response({error:"not found"},404):response({messages:(result.data??[]).reverse(),customer:meta.data});
 }
 const result=await ctx.db.from("web_chat_customers").select("id,display_name,waiting,created_at").eq("owner_id",ctx.owner).order("waiting",{ascending:false}).order("created_at",{ascending:false}).limit(200);
 return result.error?response({error:"unavailable"},503):response({customers:result.data});
}
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==testCatalogOrigin)return response({error:"origin"},403);
 const ctx=await context();if(!ctx)return response({error:"unauthorized"},403);
 const input=await request.json().catch(()=>null);
 if(!input||typeof input.customer!=="string"||typeof input.body!=="string"||!input.body.trim()||input.body.length>8000||typeof input.request_id!=="string"||!/^[a-f0-9-]{36}$/i.test(input.request_id))return response({error:"invalid"},400);
 const prior=await ctx.db.from("web_chat_messages").select("id,customer_id,author,body").eq("owner_id",ctx.owner).eq("id",input.request_id).maybeSingle();if(prior.error)return response({error:"unavailable"},503);if(prior.data)return prior.data.customer_id===input.customer&&prior.data.author==="owner"&&prior.data.body===input.body.trim()?response({ok:true}):response({error:"request conflict"},409);
 const updated=await ctx.db.from("web_chat_customers").update({waiting:true}).eq("owner_id",ctx.owner).eq("id",input.customer).select("id").maybeSingle();
 if(updated.error||!updated.data)return response({error:"unknown customer"},404);
 const saved=await ctx.db.from("web_chat_messages").insert({id:input.request_id,owner_id:ctx.owner,customer_id:input.customer,author:"owner",body:input.body.trim()});
 if(saved.error){const again=await ctx.db.from("web_chat_messages").select("customer_id,author,body").eq("owner_id",ctx.owner).eq("id",input.request_id).maybeSingle();if(!again.error&&again.data&&again.data.customer_id===input.customer&&again.data.author==="owner"&&again.data.body===input.body.trim())return response({ok:true});return response({error:"unavailable"},503)}return response({ok:true});
}
export async function PATCH(request:NextRequest){
 if(request.headers.get("origin")!==testCatalogOrigin)return response({error:"origin"},403);
 const ctx=await context();if(!ctx)return response({error:"unauthorized"},403);
 const input=await request.json().catch(()=>null);
 if(!input||typeof input.customer!=="string"||typeof input.waiting!=="boolean")return response({error:"invalid"},400);
 const updated=await ctx.db.from("web_chat_customers").update({waiting:input.waiting}).eq("owner_id",ctx.owner).eq("id",input.customer).select("id").maybeSingle();
 return updated.error||!updated.data?response({error:"unknown customer"},404):response({ok:true});
}
