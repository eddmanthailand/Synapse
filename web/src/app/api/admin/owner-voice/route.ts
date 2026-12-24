import {getTestOwner} from "@/lib/line/test-owner";
import {ownerVoiceModel,pilotDurationMs,pilotIdleMs} from "@/lib/owner-voice-pilot";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
const reason="ยังไม่เปิดคุยสด เพราะระบบจำกัด AI Credit และตัดสายจากเซิร์ฟเวอร์ยังไม่พร้อม";
const status=()=>({enabled:false,model:ownerVoiceModel,reason,plannedDurationMs:pilotDurationMs,plannedIdleMs:pilotIdleMs});
export async function GET(){
 const ctx=await getTestOwner();if(!ctx)return Response.json({error:"ไม่มีสิทธิ์ใช้งาน"},{status:403,headers});
 return Response.json(status(),{headers});
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return Response.json({error:"คำขอไม่ถูกต้อง"},{status:403,headers});
 const ctx=await getTestOwner();if(!ctx)return Response.json({error:"ไม่มีสิทธิ์ใช้งาน"},{status:403,headers});
 // Fail before any provider call, credential creation, microphone request or
 // reservation. A feature flag or an API key is not sufficient to enable voice.
 return Response.json({error:reason,...status()},{status:503,headers});
}