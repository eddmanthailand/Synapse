import {getTestOwner} from "@/lib/line/test-owner";
import {testServer} from "@/lib/ai/test-server";
import {remainingPercent} from "@/lib/owner-storage";
export const dynamic="force-dynamic";
export async function GET(){const ctx=await getTestOwner(),db=testServer();if(!ctx||!db)return Response.json({error:"ไม่มีสิทธิ์"},{status:403});const {data,error}=await db.rpc("owner_storage_summary",{p_owner:ctx.owner}).single();if(error||!data)return Response.json({error:"ตรวจพื้นที่ไม่ได้"},{status:503});const s=data as {used_bytes:number;limit_bytes:number;held_bytes:number};return Response.json({remaining:remainingPercent(Number(s.used_bytes),Number(s.limit_bytes),Number(s.held_bytes))},{headers:{"Cache-Control":"private, no-store"}});}
