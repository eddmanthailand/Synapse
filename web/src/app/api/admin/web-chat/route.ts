import {recordAssistantDelivery} from "@/lib/owner-assistant-delivery";
import {createClient,hasSupabaseConfig} from "@/lib/supabase/server";
import {catalogServer} from "@/lib/catalog/public-test";
import {NextRequest,NextResponse} from "next/server";
import {defaultStaffName,staffDisplayName} from "@/lib/web-chat/sender";
import {webChatOrigin} from "@/lib/web-chat/session";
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
   ctx.db.from("web_chat_messages").select("id,author,body,created_at,sender_actor_id,sender_display_name").eq("owner_id",ctx.owner).eq("customer_id",id).order("created_at",{ascending:false}).limit(150),
   ctx.db.from("web_chat_customers").select("id,display_name,waiting,created_at").eq("owner_id",ctx.owner).eq("id",id).maybeSingle(),
  ]);
  if(result.error||meta.error)return response({error:"unavailable"},503);if(!meta.data)return response({error:"not found"},404);
  const ids=(result.data??[]).map(m=>m.id);const files=ids.length?await ctx.db.from("web_chat_attachments").select("id,message_id,name,mime,size").eq("owner_id",ctx.owner).eq("customer_id",id).in("message_id",ids):{data:[],error:null};
  return response({messages:(result.data??[]).reverse(),customer:meta.data,attachments:files.error?[]:files.data??[],attachmentsReady:!files.error});
 }
 const result=await ctx.db.from("web_chat_customers").select("id,display_name,waiting,created_at").eq("owner_id",ctx.owner).order("waiting",{ascending:false}).order("created_at",{ascending:false}).limit(200);
 const sender=await ctx.db.from("web_chat_sender_settings").select("display_name,updated_at").eq("owner_id",ctx.owner).maybeSingle();
 return result.error?response({error:"unavailable"},503):response({customers:result.data,senderName:sender.data?.display_name??defaultStaffName,senderSettingsReady:!sender.error,senderVersion:sender.data?.updated_at??null});
}
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==webChatOrigin)return response({error:"origin"},403);
 const ctx=await context();if(!ctx)return response({error:"unauthorized"},403);
 const input=await request.json().catch(()=>null);
 if(!input||typeof input.customer!=="string"||typeof input.body!=="string"||!input.body.trim()||input.body.length>8000||typeof input.request_id!=="string"||!/^[a-f0-9-]{36}$/i.test(input.request_id))return response({error:"invalid"},400);
 const success=async()=>response({ok:true,receiptSaved:await recordAssistantDelivery(ctx.db,ctx.owner,input.request_id,"web")});
 const prior=await ctx.db.from("web_chat_messages").select("id,customer_id,author,body").eq("owner_id",ctx.owner).eq("id",input.request_id).maybeSingle();if(prior.error)return response({error:"unavailable"},503);if(prior.data)return prior.data.customer_id===input.customer&&prior.data.author==="owner"&&prior.data.body===input.body.trim()?await success():response({error:"request conflict"},409);
 const updated=await ctx.db.from("web_chat_customers").update({waiting:true}).eq("owner_id",ctx.owner).eq("id",input.customer).select("id").maybeSingle();
 if(updated.error||!updated.data)return response({error:"unknown customer"},404);
 const saved=await ctx.db.from("web_chat_messages").insert({id:input.request_id,owner_id:ctx.owner,customer_id:input.customer,author:"owner",sender_actor_id:ctx.owner,body:input.body.trim()});
 if(saved.error){const again=await ctx.db.from("web_chat_messages").select("customer_id,author,body").eq("owner_id",ctx.owner).eq("id",input.request_id).maybeSingle();if(!again.error&&again.data&&again.data.customer_id===input.customer&&again.data.author==="owner"&&again.data.body===input.body.trim())return await success();return response({error:"unavailable"},503)}return await success();
}
export async function PATCH(request:NextRequest){
 if(request.headers.get("origin")!==webChatOrigin)return response({error:"origin"},403);
 const ctx=await context();if(!ctx)return response({error:"unauthorized"},403);
 const input=await request.json().catch(()=>null);
 if(!input||typeof input.customer!=="string"||typeof input.waiting!=="boolean")return response({error:"invalid"},400);
 let query=ctx.db.from("web_chat_customers").update({waiting:input.waiting}).eq("owner_id",ctx.owner).eq("id",input.customer);
 if(Object.hasOwn(input,"expectedWaiting")){if(typeof input.expectedWaiting!=="boolean")return response({error:"invalid version"},400);query=query.eq("waiting",input.expectedWaiting);}
 const updated=await query.select("id").maybeSingle();
 return updated.error?response({error:"unavailable"},503):!updated.data?response({error:"unknown customer or changed state"},Object.hasOwn(input,"expectedWaiting")?409:404):response({ok:true});
}

export async function PUT(request:NextRequest){
 if(request.headers.get("origin")!==webChatOrigin)return response({error:"origin"},403);
 const ctx=await context();if(!ctx)return response({error:"unauthorized"},403);
 const input=await request.json().catch(()=>null),displayName=staffDisplayName(input?.displayName);
 if(!displayName)return response({error:"ชื่อผู้ตอบไม่ถูกต้อง"},400);
 const row={owner_id:ctx.owner,display_name:displayName,updated_at:new Date().toISOString()};
 if(Object.hasOwn(input,"expectedUpdatedAt")){
  const v=input.expectedUpdatedAt;if(v!==null&&typeof v!=="string")return response({error:"invalid version"},400);
  const saved=v===null?await ctx.db.from("web_chat_sender_settings").insert(row).select("display_name").maybeSingle():await ctx.db.from("web_chat_sender_settings").update(row).eq("owner_id",ctx.owner).eq("updated_at",v).select("display_name").maybeSingle();
  return saved.error||!saved.data?response({error:"ข้อมูลเปลี่ยนแล้ว กรุณาตรวจใหม่"},409):response({ok:true,displayName});
 }
 const saved=await ctx.db.from("web_chat_sender_settings").upsert(row,{onConflict:"owner_id"});
 return saved.error?response({error:"unavailable"},503):response({ok:true,displayName});
}
