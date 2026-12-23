import {getTestOwner} from "@/lib/line/test-owner";
import {resolveTestDestination} from "@/lib/line/test-account";
import {catalogServer} from "@/lib/catalog/public-test";
import {chatAlertHref,type ChatAlert} from "@/lib/owner-chat-alerts";
export const dynamic="force-dynamic";
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){
 const ctx=await getTestOwner();if(!ctx)return response({error:"ไม่มีสิทธิ์"},403);
 const db=catalogServer(),destination=await resolveTestDestination(),since=new Date(Date.now()-86400000).toISOString();
 const [line,web]=await Promise.all([
  destination?ctx.db.from("line_test_inbox").select("line_message_id,line_user_id,received_at").eq("owner_id",ctx.owner).eq("destination",destination).neq("message_type","unsent").gte("received_at",since).order("received_at",{ascending:false}).limit(50):null,
  db?db.from("web_chat_messages").select("id,customer_id,created_at").eq("owner_id",ctx.owner).eq("author","customer").gte("created_at",since).order("created_at",{ascending:false}).limit(50):null
 ]);
 const webIds=[...new Set((web?.data??[]).map(m=>m.customer_id))];
 const names=webIds.length&&db?await db.from("web_chat_customers").select("id,display_name").eq("owner_id",ctx.owner).in("id",webIds):null;
 const byId=new Map((names?.data??[]).map(c=>[c.id,c.display_name]));
 const lineIds=[...new Set((line?.data??[]).map(m=>m.line_user_id))];
 const linked=lineIds.length?await ctx.db.from("synapse_test_customer_identities").select("identity_key,customer_id").eq("owner_id",ctx.owner).eq("channel","line").in("identity_key",lineIds):null;
 const crmIds=[...new Set((linked?.data??[]).map(c=>c.customer_id))];
 const crm=crmIds.length?await ctx.db.from("synapse_test_customers").select("id,display_name").eq("owner_id",ctx.owner).in("id",crmIds):null;
 const crmNames=new Map((crm?.data??[]).map(c=>[c.id,c.display_name]));
 const lineNames=new Map((linked?.data??[]).map(c=>[c.identity_key,crmNames.get(c.customer_id)]));
 const alerts:ChatAlert[]=[
  ...(line?.data??[]).map(m=>({id:"line:"+m.line_message_id,channel:"line" as const,customerId:m.line_user_id,customerName:lineNames.get(m.line_user_id)||"ลูกค้า LINE · "+m.line_user_id.slice(-6),at:m.received_at})),
  ...(web?.data??[]).map(m=>({id:"web:"+m.id,channel:"web" as const,customerId:m.customer_id,customerName:byId.get(m.customer_id)||"ลูกค้า Web Chat",at:m.created_at}))
 ].filter(a=>chatAlertHref(a)).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 return response({owner:ctx.owner,alerts,channels:{line:!!destination&&!line?.error,web:!!db&&!web?.error}});
}
