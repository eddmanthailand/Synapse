import {getTestOwner} from "@/lib/line/test-owner";
import {activeConversation} from "@/lib/owner-assistant-conversations-server";
import {historyPageSize,chronologicalHistory} from "@/lib/owner-assistant-conversations";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
const json=(value:unknown,status=200)=>Response.json(value,{status,headers});
export async function GET(req:Request){
 const ctx=await getTestOwner();if(!ctx)return json({error:"ไม่มีสิทธิ์"},403);
 let conversationId:string;try{conversationId=await activeConversation(ctx.owner,ctx.owner);}catch{return json({error:"โหลดบทสนทนาไม่ได้"},503);}
 const params=new URL(req.url).searchParams,archive=params.get("archive")==="1",offset=Number(params.get("offset")??"0");
 if(!Number.isSafeInteger(offset)||offset<0||offset>100000)return json({error:"หน้าประวัติไม่ถูกต้อง"},400);
 let query=ctx.db.from("owner_assistant_messages").select("request_id,role,body,file_names,target_path,created_at,conversation_id").eq("owner_id",ctx.owner).eq("actor_id",ctx.owner);
 query=archive?query.neq("conversation_id",conversationId):query.eq("conversation_id",conversationId);
 const {data,error}=await query.order("created_at",{ascending:false}).order("request_id",{ascending:false}).order("role",{ascending:true}).range(offset,offset+historyPageSize);
 if(error)return json({error:"โหลดประวัติไม่สำเร็จ"},503);
 return json({conversationId,messages:chronologicalHistory((data??[]).slice(0,historyPageSize)),hasMore:(data??[]).length>historyPageSize,nextOffset:offset+historyPageSize});
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return json({error:"คำขอไม่ถูกต้อง"},403);
 const ctx=await getTestOwner();if(!ctx)return json({error:"ไม่มีสิทธิ์"},403);
 try{const body=await req.json();if(body?.action!=="new")return json({error:"คำขอไม่ถูกต้อง"},400);
 return json({conversationId:await activeConversation(ctx.owner,ctx.owner,true)});}catch{return json({error:"เริ่มบทสนทนาไม่ได้"},503);}
}
