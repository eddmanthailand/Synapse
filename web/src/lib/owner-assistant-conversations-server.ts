import {testServer} from "@/lib/ai/test-server";
export async function activeConversation(owner:string,actor:string,reset=false){
 if(owner!==actor||owner!==process.env.SYNAPSE_LINE_TEST_OWNER_ID)throw Error("ไม่มีสิทธิ์");
 const db=testServer();if(!db)throw Error("ยังไม่พร้อม");
 const table=db.from("owner_assistant_conversations");
 if(reset){
  const {data,error}=await table.upsert({owner_id:owner,actor_id:actor,conversation_id:crypto.randomUUID(),created_at:new Date().toISOString(),owner_digest:[]},{onConflict:"owner_id,actor_id"}).select("conversation_id").single();
  if(error)throw Error("เริ่มบทสนทนาไม่ได้");return data.conversation_id as string;
 }
 const exists=await table.select("conversation_id").eq("owner_id",owner).eq("actor_id",actor).maybeSingle();
 if(exists.error)throw Error("โหลดบทสนทนาไม่ได้");
 if(exists.data)return exists.data.conversation_id as string;
 const {error}=await table.upsert({owner_id:owner,actor_id:actor},{onConflict:"owner_id,actor_id",ignoreDuplicates:true});
 if(error)throw Error("เปิดบทสนทนาไม่ได้");
 const result=await table.select("conversation_id").eq("owner_id",owner).eq("actor_id",actor).single();
 if(result.error)throw Error("เปิดบทสนทนาไม่ได้");return result.data.conversation_id as string;
}
