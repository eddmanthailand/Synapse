import test from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node native TypeScript import extension.
import {buildConversationContext,byteLength,historyPageSize,recentModelMessages,chronologicalHistory} from "../src/lib/owner-assistant-conversations.ts";
test("bounded recent messages, chronological ordering, owner intent only with provenance",()=>{
 const rows=Array.from({length:80},(_,i)=>({role:i%2?"user":"assistant",body:i%2?"ต้องเช็คยอดงาน":"ผู้ช่วยอ้างว่าบันทึกแล้ว",created_at:"2026-12-23T00:00:00Z",request_id:String(i)}));
 const c=buildConversationContext(rows);
 assert.equal(historyPageSize,40);assert.ok(c.recent.length<=recentModelMessages);
 assert.equal(c.recent.at(-1)?.request_id,"0");
 assert.ok(c.olderOwnerExcerpts.length>0);
 assert.ok(c.olderOwnerExcerpts.every(x=>x.quote==="ต้องเช็คยอดงาน"&&x.request_id&&x.at));
 assert.ok(byteLength(c)<=6000);
});
test("tiny budget does not exceed context cap or promote notices into model context",()=>{
 const rows=Array.from({length:100},(_,i)=>({role:i%3===0?"notice":"user",body:"ต้องบันทึก".repeat(1000),created_at:"2026-12-23",request_id:String(i)}));
 const c=buildConversationContext(rows,1000);
 assert.ok(byteLength(c)<=1000);assert.ok(c.recent.every(x=>x.role==="user"));
});
test("reset means empty history context",()=>assert.deepEqual(buildConversationContext([]),{recent:[],olderOwnerExcerpts:[]}));

test("same-timestamp atomic request places Owner question before AI reply even with reversed DB ties",()=>{
 const rows=[{role:"user",body:"ถาม",created_at:"2026-12-24T12:00:00.001Z",request_id:"new"},{role:"assistant",body:"ตอบ",created_at:"2026-12-24T12:00:00.001Z",request_id:"new"},{role:"assistant",body:"ตอบเก่า",created_at:"2026-12-24T11:00:00.001Z",request_id:"old"},{role:"user",body:"ถามเก่า",created_at:"2026-12-24T11:00:00.001Z",request_id:"old"}];
 assert.deepEqual(chronologicalHistory(rows).map(m=>m.body),["ถามเก่า","ตอบเก่า","ถาม","ตอบ"]);
 assert.equal(rows[0].body,"ถาม");
});

import {mergeConversationTimeline} from "../src/lib/owner-assistant-conversations";
test("polling does not move local navigation exchange after the next user question",()=>{const a={id:"a:user",text:"A"},b={id:"a:assistant",text:"answer A"},nav={id:undefined,text:"open menu"},navReply={id:undefined,text:"opened"},c={id:"c:user",text:"C"},d={id:"c:assistant",text:"answer C"};assert.deepEqual(mergeConversationTimeline([a,b,nav,navReply,c],[a,b,c,d]),[a,b,nav,navReply,c,d]);});
