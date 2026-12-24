const sessionIdPattern=/^gen-rt-[0-9]{1,20}-[A-Za-z0-9_-]{5,100}$/;
const verifiedModelIds=new Set(["openai/gpt-realtime-2.1-mini","openai/gpt-realtime-2.1-mini-20261223"]);
export type VoiceSettlement={generationId:string;provider:"OpenAI"|"Azure";model:string;costUsd:number;inputTokens:number;outputTokens:number;cachedTokens:number};
export function isVoiceSessionId(value:unknown):value is string{return typeof value==="string"&&sessionIdPattern.test(value);}
const finite=(x:unknown):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
const count=(x:unknown):x is number=>finite(x)&&Number.isSafeInteger(x);
/**
 * Provider readback candidate, not an actual wallet debit. Caller must use
 * a server-observed session ID, wait for closed/final generation and accept
 * only independently verified transcription billing coverage. Azure or BYOK
 * records are never accepted for this configured OpenAI-only pilot.
 */
function validateGeneration(payload:unknown,expectedId:string,expectedProvider:"OpenAI"|"Azure"):VoiceSettlement|null{
 if(!isVoiceSessionId(expectedId)||!payload||typeof payload!=="object")return null;
 const row=(payload as Record<string,unknown>).data;
 if(!row||typeof row!=="object")return null;
 const r=row as Record<string,unknown>;
 if(r.id!==expectedId||typeof r.model!=="string"||!verifiedModelIds.has(r.model)||r.provider_name!==expectedProvider||r.is_byok!==false)return null;
 if(typeof r.finish_reason!=="string"||!r.finish_reason||typeof r.native_finish_reason!=="string"||!r.native_finish_reason)return null;
 if(!finite(r.total_cost)||!finite(r.usage)||r.total_cost!==r.usage||!count(r.native_tokens_prompt)||!count(r.native_tokens_completion)||!count(r.native_tokens_cached)||r.native_tokens_cached>r.native_tokens_prompt)return null;
 return {generationId:expectedId,provider:expectedProvider,model:r.model,costUsd:r.total_cost,inputTokens:r.native_tokens_prompt,outputTokens:r.native_tokens_completion,cachedTokens:r.native_tokens_cached};
}
export function validateVoiceGeneration(payload:unknown,expectedId:string){return validateGeneration(payload,expectedId,"OpenAI");}
/** Explicit disabled Azure voice-dialogue-only mode. Never substitute this for native transcripts. */
export function validateAzureVoiceGeneration(payload:unknown,expectedId:string){return validateGeneration(payload,expectedId,"Azure");}
/** Read-only server-side provider record lookup. No inference, no logs or browser key. */
export async function readVoiceGeneration(id:string,serverKey:string){
 if(!isVoiceSessionId(id)||!serverKey.trim())return null;
 const url=new URL("https://openrouter.ai/api/v1/generation");url.searchParams.set("id",id);
 try{const res=await fetch(url,{headers:{Authorization:"Bearer "+serverKey},cache:"no-store",signal:AbortSignal.timeout(5000),redirect:"error"});
  return res.ok?validateVoiceGeneration(await res.json(),id):null;
 }catch{return null;}
}