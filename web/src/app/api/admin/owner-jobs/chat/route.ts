import {getTestOwner} from "@/lib/line/test-owner";
import {testServer} from "@/lib/ai/test-server";
import {getOwnerJob} from "@/lib/owner-jobs-server";
import {resolveTestDestination} from "@/lib/line/test-account";
export const dynamic="force-dynamic";
const respond=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private,no-store"}});
type Message={channel:"web"|"line";id:string;author:string;body:string|null;at:string};
export async function GET(req:Request){
 const ctx=await getTestOwner(),db=testServer();if(!ctx||!db)return respond({error:"ไม่มีสิทธิ์"},403);
 try{
  const job=await getOwnerJob(ctx.owner,new URL(req.url).searchParams.get("job")||"");
  const {data:identities,error}=await db.from("synapse_test_customer_identities").select("channel,identity_key").eq("owner_id",ctx.owner).eq("customer_id",job.customer_id);
  if(error)throw Error();
  const linked=identities.filter(i=>!job.conversation_ref||job.conversation_ref===i.channel+":"+i.identity_key);
  const messages:Message[]=[],unavailable:string[]=[];
  for(const identity of linked){
   if(identity.channel==="web"){
    const {data,error}=await db.from("web_chat_messages").select("id,author,body,created_at").eq("owner_id",ctx.owner).eq("customer_id",identity.identity_key).order("created_at",{ascending:false}).limit(100);
    if(error){unavailable.push("เว็บแชต");continue;}
    messages.push(...data.map(m=>({channel:"web" as const,id:m.id,author:m.author,body:m.body,at:m.created_at})));
   }else if(identity.channel==="line"){
    const destination=await resolveTestDestination();if(!destination){unavailable.push("LINE");continue;}
    const [incoming,outgoing]=await Promise.all([
     db.from("line_test_inbox").select("line_message_id,body,occurred_at,message_type").eq("owner_id",ctx.owner).eq("destination",destination).eq("line_user_id",identity.identity_key).order("occurred_at",{ascending:false}).limit(100),
     db.from("line_test_outbox").select("request_id,body,created_at,author,status").eq("owner_id",ctx.owner).eq("destination",destination).eq("line_user_id",identity.identity_key).eq("status","accepted").order("created_at",{ascending:false}).limit(100)
    ]);
    if(incoming.error||outgoing.error){unavailable.push("LINE");continue;}
    messages.push(...incoming.data.map(m=>({channel:"line" as const,id:m.line_message_id,author:"customer",body:m.body||"["+m.message_type+"]",at:m.occurred_at})),...outgoing.data.map(m=>({channel:"line" as const,id:"out-"+m.request_id,author:m.author==="ai"?"ai":"owner",body:m.body,at:m.created_at})));
   }
  }
  return respond({messages:messages.sort((a,b)=>b.at.localeCompare(a.at)).slice(0,100).reverse(),linked:linked.length,original:!!job.conversation_ref&&linked.length>0,unavailable:[...new Set(unavailable)]});
 }catch{return respond({error:"โหลดประวัติแชตไม่ได้"},503);}
}
