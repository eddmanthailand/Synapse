import {getTestOwner} from "@/lib/line/test-owner";
import {testServer} from "@/lib/ai/test-server";
import {filePath,webChatFileBucket,fileDownload} from "@/lib/web-chat/attachments";
export async function GET(req:Request){
 const ctx=await getTestOwner(),db=testServer();if(!ctx||!db)return new Response(null,{status:403});
 const id=new URL(req.url).searchParams.get("id");if(!id)return new Response(null,{status:400});
 const {data,error}=await db.from("web_chat_attachments").select("customer_id,message_id,name").eq("owner_id",ctx.owner).eq("id",id).maybeSingle();
 if(error||!data)return new Response(null,{status:404});
 const file=await db.storage.from(webChatFileBucket).download(filePath(ctx.owner,data.customer_id,data.message_id,id));
 return file.error||!file.data?new Response(null,{status:404}):fileDownload(file.data,data.name);
}
