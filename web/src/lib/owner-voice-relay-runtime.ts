import {OwnerVoiceRelay,voiceRelayReady,type VoiceRelayAudit} from "./owner-voice-relay";
import {ownerVoiceModel} from "./owner-voice-pilot";
/** Exact production provider route. The server alone constructs query settings and headers. */
export function upstreamVoiceUrl(){
 const url=new URL("https://openrouter.ai/api/alpha/realtime");
 url.searchParams.set("model",ownerVoiceModel);
 url.searchParams.set("provider",JSON.stringify({only:["openai"],order:["openai"],allow_fallbacks:false}));
 return url.href;
}
export type RelaySocket={
 send(value:string):void;
 close(code?:number,reason?:string):void;
 addEventListener(type:"message"|"close"|"error",listener:(event:{data?:unknown})=>void):void;
};
type Admission={owner:string;actor:string;requestId:string};
type RelayBackend={
 reserve:(admission:Admission)=>Promise<"reserved"|"denied">;
 openUpstream:(url:string,onAttempt:()=>void)=>Promise<RelaySocket>;
 saveAudit:(admission:Admission,audit:VoiceRelayAudit)=>Promise<void>;
 now:()=>number;
};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function validVoiceAdmission(a:Admission){return uuid.test(a.owner)&&a.actor===a.owner&&uuid.test(a.requestId);}
/**
 * Durable Object / fixture adapter. Production caller must validate owner identity
 * and single-use scoped ticket before calling this. A compile-time hard block
 * rejects all attempts until provider final billing verification and DB admission
 * exist. Does not expose provider key. Client sockets are closed on denial.
 */
export async function startOwnerVoiceRelay(a:Admission,client:RelaySocket,backend:RelayBackend){
 if(!validVoiceAdmission(a)||!voiceRelayReady){client.close(1008,"voice_unavailable");return false;}
 if(await backend.reserve(a)!=="reserved"){client.close(1008,"credit_unavailable");return false;}
 return runReservedRelay(a,client,backend);
}
/** Internal implementation tested only against fixture sockets. Do not export to routes. */
async function runReservedRelay(a:Admission,client:RelaySocket,backend:RelayBackend){
 let upstream:RelaySocket|null=null,ended=false,timer:ReturnType<typeof setInterval>|undefined;
 const relay=new OwnerVoiceRelay({now:backend.now,sendUpstream:event=>upstream?.send(JSON.stringify(event)),
  closeUpstream:()=>{ended=true;if(timer)clearInterval(timer);try{upstream?.close(1000,"client_closed");}catch{/* final audit still required */}},
  sendClient:event=>{try{client.send(JSON.stringify(event));if(event.type==="stopped")client.close(1000,"session_ended");}catch{/* disconnected */}},
  recordClose:audit=>{void backend.saveAudit(a,audit).catch(()=>{/* durable reservation remains held; reconciliation required */});}});
 client.addEventListener("close",()=>relay.disconnect());
 client.addEventListener("error",()=>relay.disconnect());
 client.addEventListener("message",event=>{
  if(typeof event.data!=="string"||event.data.length>16000){relay.disconnect();return;}
  try{relay.client(JSON.parse(event.data));}catch{relay.disconnect();}
 });
 // Timer runs independently of browser frames. A real Durable Object must add a
 // persisted deadline and alarm to recover reservation on isolate restart.
 timer=setInterval(()=>relay.tick(),250);
 try{
  upstream=await backend.openUpstream(upstreamVoiceUrl(),()=>relay.markAttempted());
  if(ended){upstream.close(1000,"session_ended");return false;}
  relay.markConnected();
  upstream.addEventListener("message",event=>{
   if(typeof event.data!=="string"||event.data.length>100000){relay.disconnect();return;}
   try{relay.provider(JSON.parse(event.data));}catch{relay.disconnect();}
  });
  upstream.addEventListener("close",()=>relay.disconnect());
  upstream.addEventListener("error",()=>relay.disconnect());
  return true;
 }catch{relay.disconnect();return false;}
}