import test from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node native TypeScript import extension
import {isVoiceSessionId,validateVoiceGeneration,validateAzureVoiceGeneration} from "../src/lib/owner-voice-settlement.ts";
const id="gen-rt-1798131034-F3IKT6bgJnBL0IafWd6M";
const data={id,provider_name:"OpenAI",model:"openai/gpt-realtime-2.1-mini-20261223",finish_reason:"stop",native_finish_reason:"client_closed",is_byok:false,total_cost:.001,usage:.001,native_tokens_prompt:60,native_tokens_completion:30,native_tokens_cached:0};
test("accepts exact pinned provider record candidate with actual cost and native counts",()=>{
 assert.equal(validateVoiceGeneration({data},id)?.costUsd,.001);
 assert.equal(isVoiceSessionId(id),true);
});
test("Azure prior handshake record is not an acceptable pinned-provider settlement",()=>assert.equal(validateVoiceGeneration({data:{...data,provider_name:"Azure",total_cost:0,usage:0}},id),null));
test("missing/ambiguous/estimated data cannot debit or release",()=>{
 for(const patch of [{total_cost:null},{usage:0},{native_tokens_prompt:null},{native_tokens_cached:100},{finish_reason:""},{native_finish_reason:null},{is_byok:true},{model:"other"},{id:"gen-rt-100-other"}])
  assert.equal(validateVoiceGeneration({data:{...data,...patch}},id),null);
 assert.equal(validateVoiceGeneration(null,id),null);assert.equal(isVoiceSessionId("arbitrary"),false);
});
test("explicit Azure mode only accepts Azure records and preserves actual zero",()=>{const a={...data,provider_name:"Azure",total_cost:0,usage:0,native_tokens_prompt:0,native_tokens_completion:0,native_tokens_cached:0};assert.equal(validateAzureVoiceGeneration({data:a},id)?.costUsd,0);assert.equal(validateAzureVoiceGeneration({data},id),null);assert.equal(validateVoiceGeneration({data:a},id),null);});