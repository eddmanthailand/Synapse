import {NextRequest,NextResponse} from "next/server";
import {webContext,customer,SESSION,sha,cookieOptions} from "@/lib/web-chat/session";
import {webMessage} from "@/lib/web-chat/validation";
import {webReply} from "@/lib/web-chat/reply";
import {testCatalogOrigin} from "@/lib/catalog/public-url";
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){
 const ctx=await webContext();if(!ctx)return json({error:"unavailable"},503);
 const user=await customer(ctx);if(!user)return json({error:"login_required"},401);
 const messages=await ctx.db.from("web_chat_messages").select("id,author,body,created_at,sender_display_name").eq("owner_id",ctx.owner).eq("customer_id",user.id).order("created_at",{ascending:false}).limit(80);
 if(messages.error)return json({error:"unavailable"},503);
 const attachments=await ctx.db.from("web_chat_attachments").select("id,message_id,name,mime,size").eq("owner_id",ctx.owner).eq("customer_id",user.id).in("message_id",(messages.data??[]).length?(messages.data??[]).map(m=>m.id):["00000000-0000-0000-0000-000000000000"]);
 return json({attachments:attachments.error?[]:attachments.data,attachmentsReady:!attachments.error,name:user.display_name,waiting:user.waiting,messages:(messages.data??[]).reverse()});
}
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==testCatalogOrigin)return json({error:"origin"},403);
 const ctx=await webContext();if(!ctx)return json({error:"unavailable"},503);
 const user=await customer(ctx);if(!user)return json({error:"login_required"},401);
 const raw=await request.text();if(raw.length>30000)return json({error:"too_large"},400);
 let input;try{input=webMessage(JSON.parse(raw));}catch{return json({error:"invalid"},400);}
 if(!input)return json({error:"invalid"},400);
 const accepted=await ctx.db.rpc("web_chat_accept",{p_owner:ctx.owner,p_customer:user.id,p_id:input.id,p_body:input.body.trim()});
 if(accepted.error)return json({error:"unavailable"},503);
 if(accepted.data==="limited")return json({error:"limited"},429);
 if(accepted.data==="duplicate")return json({ok:true});
 if(accepted.data!=="accepted")return json({error:"unavailable"},503);
 try{await webReply(ctx,user.id,input.id,input.body.trim(),user.waiting);}catch{await ctx.db.from("web_chat_customers").update({waiting:true}).eq("owner_id",ctx.owner).eq("id",user.id);}
 return json({ok:true});
}
export async function DELETE(request:NextRequest){
 if(request.headers.get("origin")!==testCatalogOrigin)return json({error:"origin"},403);
 const ctx=await webContext(),token=request.cookies.get(SESSION)?.value;
 if(ctx&&token)await ctx.db.from("web_chat_sessions").delete().eq("owner_id",ctx.owner).eq("token_hash",sha(token));
 const response=json({ok:true});response.cookies.set(SESSION,"",{...cookieOptions,maxAge:0});return response;
}
