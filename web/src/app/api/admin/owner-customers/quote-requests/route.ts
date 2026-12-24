import {getTestOwner} from "@/lib/line/test-owner";
import {testServer} from "@/lib/ai/test-reply";
import {validChatIdentity} from "@/lib/owner-chat-profile";
import {readOpenQuotes,changeQuoteState,readQuoteHistory} from "@/lib/chat-quote-requests";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const ctx=await getTestOwner(),db=testServer();if(!ctx||!db)return Response.json({error:"ไม่มีสิทธิ์"},{status:403});
 const params=new URL(request.url).searchParams,channel=params.get("channel"),identity=params.get("identity");
 if((channel!=="web"&&channel!=="line")||!validChatIdentity(channel,identity))return Response.json({error:"ข้อมูลไม่ถูกต้อง"},{status:400});
 const [open,history]=await Promise.all([readOpenQuotes(db,ctx.owner,channel,identity),readQuoteHistory(db,ctx.owner,channel,identity)]);
 return Response.json({...open,history},{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(request:Request){
 const ctx=await getTestOwner(),db=testServer();if(!ctx||!db||request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"ไม่มีสิทธิ์"},{status:403});
 const b=await request.json().catch(()=>null);
 if(!b||b.confirmed!==true||(b.channel!=="web"&&b.channel!=="line")||!validChatIdentity(b.channel,b.identityKey)||typeof b.sourceId!=="string"||!b.sourceId||b.sourceId.length>128||!["unknown","pending"].includes(b.expected)||!["pending","resolved","cancelled"].includes(b.status))return Response.json({error:"ข้อมูลไม่ถูกต้อง"},{status:400});
 try{return Response.json(await changeQuoteState(db,ctx.owner,b.channel,b.identityKey,b.sourceId,b.expected,b.status))}catch(e){return Response.json({error:e instanceof Error?e.message:"บันทึกไม่ได้"},{status:409})}
}
