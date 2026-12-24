/** Server-owned transport controller, deliberately not exposed by a production route.
 * Instantiate only after an atomic wallet hold and configured provider socket.
 * Inject monotonic clock, upstream adapter and a durable audit sink. No model tools.
 */
export const limits={durationMs:60_000,idleMs:15_000,maxInputBytes:576_000,maxFrameBytes:9600,maxTurns:2,maxTurnOutputTokens:128,maxEstimatedUsd:.025,maxOutputBytes:1_440_000} as const;
type Wire={type:string;[key:string]:unknown};
export type VoiceRelayAudit={reason:string;providerSessionId:string|null;turns:number;inputBytes:number;outputBytes:number;highestEstimateUsd:number|null;settlement:"review"|"release_before_connect"};
export type VoiceRelayPorts={now:()=>number;sendUpstream:(event:Wire)=>void;closeUpstream:()=>void;sendClient:(event:Wire)=>void;recordClose:(audit:VoiceRelayAudit)=>void};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const cleanId=(v:unknown)=>typeof v==="string"&&/^gen-rt-[0-9]{1,20}-[A-Za-z0-9_-]{5,100}$/.test(v)?v:null;
function sessionMatches(s:unknown){if(!record(s)||s.max_output_tokens!==limits.maxTurnOutputTokens||!Array.isArray(s.output_modalities)||s.output_modalities.length!==1||s.output_modalities[0]!=="audio"||!Array.isArray(s.tools)||s.tools.length!==0||!record(s.audio)||!record(s.audio.input)||!record(s.audio.output))return false;const i=s.audio.input,o=s.audio.output;return i.turn_detection===null&&record(i.transcription)&&i.transcription.model==="gpt-transcribe"&&record(i.format)&&i.format.type==="audio/pcm"&&i.format.rate===24000&&record(o.format)&&o.format.type==="audio/pcm"&&o.format.rate===24000;}
/** Decode length without accessing microphone data or allocating unbounded buffers. */
function decodedLength(audio:unknown):number{
 if(typeof audio!=="string"||audio.length>limits.maxFrameBytes*4/3+4||!audio.length||audio.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(audio))return -1;
 return audio.length/4*3-(audio.endsWith("==")?2:audio.endsWith("=")?1:0);
}
export class OwnerVoiceRelay {
 private started:number;
 private lastActivity:number;
 private connected=false;
 private attempted=false;
 private configured=false;
 private closed=false;
 private providerSessionId:string|null=null;
 private inputBytes=0;
 private pendingBytes=0;
 private outputBytes=0;
 private turns=0;
 private waiting=false;
 private highestEstimateUsd:number|null=null;
 private ports:VoiceRelayPorts;
 constructor(ports:VoiceRelayPorts){this.ports=ports;this.started=this.lastActivity=ports.now();}
 /** Server connection established only after wallet reservation; no retries. */
 markAttempted(){if(!this.closed)this.attempted=true;}
 markConnected(){if(this.closed)return;this.attempted=true;this.connected=true;}
 /** Never called by the browser directly. Session config is server-controlled. */
 provider(event:unknown){
  if(this.tick()||!record(event)||typeof event.type!=="string")return;
  switch(event.type){
   case "openrouter.session.started":{
    const id=cleanId(event.session_id);if(!id||(this.providerSessionId&&this.providerSessionId!==id)){this.stop("provider_session_mismatch");return;}this.providerSessionId=id;
    break;
   }
   case "openrouter.session.cost": this.estimate(event.cost_dollars);break;
   case "session.created":
    if(!this.connected||!record(event.session)){this.stop("provider_protocol");return;}
    if(!this.providerSessionId){this.stop("missing_provider_session_id");return;}
    this.ports.sendUpstream({type:"session.update",session:{type:"realtime",instructions:"ตอบภาษาไทยอย่างกระชับ ไม่เข้าถึงหรืออ้างว่าได้บันทึกข้อมูลธุรกิจ ไม่มีสิทธิ์เรียกเครื่องมือ ให้เจ้าของใช้ผู้ช่วยข้อความเพื่อดำเนินงานจริง",output_modalities:["audio"],max_output_tokens:limits.maxTurnOutputTokens,tools:[],audio:{input:{format:{type:"audio/pcm",rate:24000},turn_detection:null,transcription:{model:"gpt-transcribe"}},output:{format:{type:"audio/pcm",rate:24000},voice:"marin"}}}});
    break;
   case "session.updated":
    if(!this.connected||!this.providerSessionId||!sessionMatches(event.session)){this.stop("provider_configuration_mismatch");return;}this.configured=true;this.lastActivity=this.ports.now();this.ports.sendClient({type:"ready"});
    break;
   case "conversation.item.input_audio_transcription.completed":
    if(this.configured&&typeof event.transcript==="string")this.ports.sendClient({type:"transcript",text:event.transcript.slice(0,4000)});
    break;
   case "response.created":
    if(!this.waiting)this.stop("unexpected_response");else this.ports.sendClient({type:"thinking"});break;
   case "response.output_audio.delta":
   case "response.audio.delta":{
    if(!this.waiting){this.stop("unexpected_audio");break;}
    // Provider frame max can be larger than client PCM frame cap.
    const audio=event.delta;if(typeof audio!=="string"||audio.length>65536||audio.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(audio)){this.stop("invalid_audio");break;}
    const bytes=audio.length/4*3-(audio.endsWith("==")?2:audio.endsWith("=")?1:0);
    if(this.outputBytes+bytes>limits.maxOutputBytes){this.stop("output_limit");break;}
    this.outputBytes+=bytes;this.lastActivity=this.ports.now();this.ports.sendClient({type:"audio",audio});break;
   }
   case "response.done":
    if(!this.waiting){this.stop("unexpected_response");break;}
    this.waiting=false;this.lastActivity=this.ports.now();this.ports.sendClient({type:"listening"});break;
   case "error": this.stop("provider_error");break;
   case "response.function_call_arguments.delta":
   case "response.function_call_arguments.done": this.stop("unexpected_tool");break;
   default: break; // Never forward arbitrary provider metadata or invoke tools.
  }
 }
 /** Caller must parse only documented cumulative ESTIMATE on provider channel. */
 estimate(usd:unknown){
  if(this.tick())return;
  if(typeof usd!=="number"||!Number.isFinite(usd)||usd<0){this.stop("invalid_cost_estimate");return;}
  this.highestEstimateUsd=Math.max(this.highestEstimateUsd??0,usd);
  if(this.highestEstimateUsd>=limits.maxEstimatedUsd)this.stop("estimate_limit");
 }
 client(event:unknown){
  if(this.tick()||!record(event)||typeof event.type!=="string")return;
  if(event.type==="hangup"){this.stop("hangup");return;}
  if(!this.configured){this.stop("not_ready");return;}
  if(event.type==="audio"){
   if(this.waiting||this.turns>=limits.maxTurns){this.stop("turn_limit");return;}
   const bytes=decodedLength(event.audio);
   if(bytes<=0||bytes%2||this.inputBytes+bytes>limits.maxInputBytes){this.stop("input_limit");return;}
   this.inputBytes+=bytes;this.pendingBytes+=bytes;this.lastActivity=this.ports.now();
   this.ports.sendUpstream({type:"input_audio_buffer.append",audio:event.audio});return;
  }
  if(event.type==="commit"){
   if(this.waiting||this.turns>=limits.maxTurns||this.pendingBytes<4800){this.stop("invalid_turn");return;}
   this.pendingBytes=0;this.turns++;this.waiting=true;this.lastActivity=this.ports.now();
   this.ports.sendUpstream({type:"input_audio_buffer.commit"});
   this.ports.sendUpstream({type:"response.create",response:{output_modalities:["audio"],max_output_tokens:limits.maxTurnOutputTokens}});
   return;
  }
  if(event.type==="interrupt"&&this.waiting){this.ports.sendUpstream({type:"response.cancel"});return;}
  this.stop("forbidden_client_event");
 }
 /** Owner-scoped server timer or durable alarm invokes independently of browser. */
 tick():boolean{
  if(this.closed)return true;
  const now=this.ports.now();
  if(now-this.started>=limits.durationMs){this.stop("duration_limit");return true;}
  if(now-this.lastActivity>=limits.idleMs){this.stop("idle_limit");return true;}
  return false;
 }
 disconnect(){this.stop("disconnect");}
 private stop(reason:string){
  if(this.closed)return;this.closed=true;
  try{this.ports.closeUpstream();}finally{
   try{this.ports.recordClose({reason,providerSessionId:this.providerSessionId,turns:this.turns,inputBytes:this.inputBytes,outputBytes:this.outputBytes,highestEstimateUsd:this.highestEstimateUsd,settlement:this.attempted?"review":"release_before_connect"});}
   finally{this.ports.sendClient({type:"stopped",reason});}
  }
 }
}
/** No estimated cost or session-created ID is sufficient to settle. Production path
 * stays disabled until actual final billing reconciliation is implemented and verified. */
export const voiceRelayReady=false;