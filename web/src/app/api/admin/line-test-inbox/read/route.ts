import {getTestOwner} from "@/lib/line/test-owner";
import {resolveTestDestination} from "@/lib/line/test-account";
import {testServer} from "@/lib/ai/test-reply";
import {isLineUserId} from "@/lib/line/webhook";
import {markLineRead} from "@/lib/line/read-receipt";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 const ctx=await getTestOwner();
 if(!ctx||!request.headers.get("content-type")?.includes("application/json")||request.headers.get("origin")!==new URL(request.url).origin)return Response.json({ok:false},{status:403});
 const body=await request.json().catch(()=>null);
 if(!isLineUserId(body?.userId)||typeof body?.messageId!=="string"||!body.messageId||body.messageId.length>128)return Response.json({ok:false},{status:400});
 const db=testServer(),dest=await resolveTestDestination(),token=process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN;
 if(!db||!dest||!token)return Response.json({ok:false},{status:503});
 const {data:message,error}=await db.from("line_test_inbox").select("line_message_id,message_type").eq("owner_id",ctx.owner).eq("destination",dest).eq("line_user_id",body.userId).eq("line_message_id",body.messageId).maybeSingle();
 if(error||!message||message.message_type==="unsent")return Response.json({ok:false},{status:404});
 const query=()=>db.from("line_test_read_tokens").select("read_token,marked_at").eq("owner_id",ctx.owner).eq("destination",dest).eq("line_message_id",body.messageId).maybeSingle();
 const result=await query();
 if(result.error)return Response.json({ok:false},{status:503});
 if(result.data?.marked_at)return Response.json({ok:true});
 if(!result.data?.read_token)return Response.json({ok:false},{status:404});
 if(!await markLineRead(result.data.read_token,token))return Response.json({ok:false},{status:502});
 const saved=await db.from("line_test_read_tokens").update({read_token:null,marked_at:new Date().toISOString()}).eq("owner_id",ctx.owner).eq("destination",dest).eq("line_message_id",body.messageId).select("marked_at,read_token").maybeSingle();
 if(saved.error||!saved.data?.marked_at||saved.data.read_token!==null)return Response.json({ok:false,lineAccepted:true},{status:503});
 return Response.json({ok:true});
}
