export const ownerVoiceModel="openai/gpt-realtime-2.1-mini";
export const ownerVoiceProfile="owner_voice_realtime";
export const voiceModels=[{id:ownerVoiceModel,name:"GPT Realtime 2.1 Mini · OpenRouter",contextLength:null,promptPrice:null,completionPrice:null}];
export function validVoiceModelSetting(model:unknown,backup:unknown,markup:unknown){return model===ownerVoiceModel&&backup===null&&typeof markup==="number"&&Number.isFinite(markup)&&markup>=1&&markup<=1000;}
export const pilotDurationMs=60_000;
export const pilotIdleMs=15_000;
export type VoiceState="idle"|"connecting"|"listening"|"thinking"|"speaking"|"stopped"|"blocked"|"error";
export const ownerVoiceStatus:Record<VoiceState,string>={
 idle:"พร้อมเริ่ม",connecting:"กำลังเชื่อมต่อ",listening:"กำลังฟัง",thinking:"กำลังคิด",speaking:"กำลังพูด",stopped:"จบการสนทนา",blocked:"ยังไม่เปิดใช้งาน",error:"เชื่อมต่อไม่สำเร็จ"
};
export function voiceDuration(elapsedMs:number){const seconds=Math.floor(Math.max(0,elapsedMs)/1000);return String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0");}
export function voiceEventPhase(event:string):VoiceState|null{
 if(event==="input_audio_buffer.speech_started")return "listening";
 if(event==="input_audio_buffer.speech_stopped"||event==="response.created")return "thinking";
 if(event==="response.output_audio.delta"||event==="response.audio.delta"||event==="output_audio_buffer.started")return "speaking";
 if(event==="response.done"||event==="output_audio_buffer.stopped")return "listening";
 return null;
}
export function canStartOwnerVoice(status:unknown):boolean{
 // Current release intentionally fail-closed. Must replace with a server-attested
 // reservation + authoritative call monitor before enabling a paid connection.
 void status;
 return false;
}
export function microphoneTranscript(event:unknown):string|null{
 if(!event||typeof event!=="object")return null;
 const x=event as Record<string,unknown>;
 if(x.type!=="conversation.item.input_audio_transcription.completed"||typeof x.transcript!=="string")return null;
 return x.transcript.trim().slice(0,4000)||null;
}