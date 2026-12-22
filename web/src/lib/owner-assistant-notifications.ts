import {buildPushPayload,type PushSubscription} from "@block65/webcrypto-web-push";
import {testServer} from "@/lib/ai/test-server";
export const mobileAssistantPath="/admin/owner-assistant-mobile";
const base64url=/^[A-Za-z0-9_-]+={0,2}$/;
export function validatePushEndpoint(value:unknown){
 if(typeof value!=="string"||value.length>2000)return null;
 try{const u=new URL(value),h=u.hostname;
  if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash)return null;
  if(!["fcm.googleapis.com","updates.push.services.mozilla.com","push.services.mozilla.com","web.push.apple.com"].includes(h)&&!h.endsWith(".push.apple.com")&&!h.endsWith(".notify.windows.com"))return null;
  return u.href;
 }catch{return null;}
}
export function validatePushSubscription(raw:unknown):PushSubscription|null{
 if(!raw||typeof raw!=="object")return null;const r=raw as PushSubscription,endpoint=validatePushEndpoint(r.endpoint);
 if(!endpoint||!r.keys||typeof r.keys.p256dh!=="string"||typeof r.keys.auth!=="string"||!base64url.test(r.keys.p256dh)||!base64url.test(r.keys.auth)||r.keys.p256dh.length>150||r.keys.auth.length>100)return null;
 try{if(Buffer.from(r.keys.p256dh,"base64url").length!==65||Buffer.from(r.keys.auth,"base64url").length!==16)return null;}catch{return null;}
 return {endpoint,expirationTime:Number.isSafeInteger(r.expirationTime)?r.expirationTime:null,keys:{p256dh:r.keys.p256dh,auth:r.keys.auth}};
}
export function pushConfiguration(){const publicKey=process.env.SYNAPSE_OWNER_PUSH_PUBLIC_KEY,privateKey=process.env.SYNAPSE_OWNER_PUSH_PRIVATE_KEY,subject=process.env.SYNAPSE_OWNER_PUSH_SUBJECT;return publicKey&&privateKey&&subject?{publicKey,privateKey,subject}:null;}
export async function sendOwnerDevicePush(subscription:PushSubscription,requestId:string){
 const vapid=pushConfiguration();if(!vapid)return "not_configured";
 if(!validatePushSubscription(subscription))return "invalid";
 try{const payload=await buildPushPayload({data:{title:"Synapse · AI ผู้ช่วย",body:"มีข้อความใหม่ในผู้ช่วยของคุณ",path:mobileAssistantPath},options:{ttl:3600,topic:requestId.replace(/-/g,"").slice(0,32),urgency:"normal"}},subscription,vapid);
  const res=await fetch(subscription.endpoint,{...payload,redirect:"error",signal:AbortSignal.timeout(5000)});
  return res.status===404||res.status===410?"expired":res.ok?"accepted":"failed";
 }catch{return "failed";}
}
// Insert a durable notice once before any notification. No customer details appear on lock screens.
export async function recordOwnerNotice(owner:string,requestId:string,body:string,targetPath:string,notify=false){
 const db=testServer();if(!db||owner!==process.env.SYNAPSE_LINE_TEST_OWNER_ID)return false;
 const inserted=await db.from("owner_assistant_messages").insert({owner_id:owner,request_id:requestId,role:"notice",body,target_path:targetPath});
 if(inserted.error)return false;
 if(!notify||!pushConfiguration())return true;
 const {data,error}=await db.from("owner_assistant_push_devices").select("endpoint,p256dh,auth_key,expiration_time").eq("owner_id",owner).limit(5);
 if(error)return true;
 await Promise.allSettled((data??[]).map(async d=>{
  const status=await sendOwnerDevicePush({endpoint:d.endpoint,expirationTime:d.expiration_time,keys:{p256dh:d.p256dh,auth:d.auth_key}},requestId);
  if(status==="expired")await db.from("owner_assistant_push_devices").delete().eq("owner_id",owner).eq("endpoint",d.endpoint);
 }));
 return true;
}
