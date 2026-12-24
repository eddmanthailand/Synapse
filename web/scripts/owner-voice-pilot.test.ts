import test from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node native TypeScript loader extension
import {canStartOwnerVoice,ownerVoiceModel,voiceDuration,voiceEventPhase,microphoneTranscript,validVoiceModelSetting} from "../src/lib/owner-voice-pilot.ts";
test("voice feature remains disabled even if forged client payload requests enable",()=>{
 assert.equal(ownerVoiceModel,"openai/gpt-realtime-2.1-mini");
 assert.equal(canStartOwnerVoice({enabled:true,key:"fake"}),false);
 assert.equal(canStartOwnerVoice({enabled:false}),false);
});
test("duration displays phone-call style and clamps negative values",()=>{
 assert.equal(voiceDuration(0),"00:00");assert.equal(voiceDuration(65000),"01:05");assert.equal(voiceDuration(-1),"00:00");
});
test("voice phases use provider events, not assistant claims",()=>{
 assert.equal(voiceEventPhase("input_audio_buffer.speech_started"),"listening");
 assert.equal(voiceEventPhase("response.created"),"thinking");
 assert.equal(voiceEventPhase("output_audio_buffer.started"),"speaking");
});
test("only final user transcripts can become reviewable composer drafts",()=>{
 assert.equal(microphoneTranscript({type:"conversation.item.input_audio_transcription.completed",transcript:" ทดสอบ "}),"ทดสอบ");
 assert.equal(microphoneTranscript({type:"response.output_audio_transcript.done",transcript:"บันทึกแล้ว"}),null);
});
test("Voice profile validates separate markup and allowlisted model only",()=>{assert.equal(validVoiceModelSetting(ownerVoiceModel,null,1.5),true);assert.equal(validVoiceModelSetting("openai/gpt-6-luna",null,1.5),false);assert.equal(validVoiceModelSetting(ownerVoiceModel,"backup",1.5),false);assert.equal(validVoiceModelSetting(ownerVoiceModel,null,0),false);});