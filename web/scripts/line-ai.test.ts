import assert from "node:assert/strict";
import test from "node:test";
import {aiRequestId,parseUsage,publicContext} from "../src/lib/ai/test-reply";
import {sendTestReply} from "../src/lib/line/push";

test("one stable scoped UUID per inbound, no new generation for duplicate webhook",()=>{
 const a=aiRequestId("owner","bot","message");
 assert.match(a,/^[0-9a-f-]{36}$/);
 assert.equal(a,aiRequestId("owner","bot","message"));
 assert.notEqual(a,aiRequestId("other","bot","message"));
 assert.notEqual(a,aiRequestId("owner","other","message"));
});
test("provider usage is mandatory, including exact nonnegative cost and native counts",()=>{
 const payload={id:"gen-test",model:"test",provider:"test",usage:{cost:0.00012,prompt_tokens:100,completion_tokens:15,prompt_tokens_details:{cached_tokens:10}}};
 assert.equal(parseUsage(payload)?.cost,0.00012);
 assert.equal(parseUsage({...payload,usage:{...payload.usage,cost:0}})?.cost,0);
 assert.equal(parseUsage({...payload,usage:{...payload.usage,cost:null}}),null);
 assert.equal(parseUsage({...payload,usage:{...payload.usage,prompt_tokens_details:{cached_tokens:101}}}),null);
});
test("only public business fields passed; private fields not sent",()=>{
 const c=publicContext({name:"ร้านทดสอบ",privacy:"PRIVATE",contact:"PRIVATE",ai_rules:"PRIVATE"},{products:[],materials:[]});
 assert.match(c,/ร้านทดสอบ/);assert.doesNotMatch(c,/PRIVATE/);
});
test("reply token used once, ambiguous response never triggers retry or push",async()=>{
 const before=fetch;
 let calls=0;
 globalThis.fetch=async(input,init)=>{
  calls++;assert.equal(String(input),"https://api.line.me/v2/bot/message/reply");assert.equal(JSON.parse(String(init?.body)).replyToken,"a".repeat(32));
  return new Response(null,{status:500});
 };
 try{assert.equal((await sendTestReply("a".repeat(32),"hello","fictional")).status,"unknown");assert.equal(calls,1)}
 finally{globalThis.fetch=before}
});
