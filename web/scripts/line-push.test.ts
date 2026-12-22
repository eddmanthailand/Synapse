import assert from "node:assert/strict";
import { test } from "node:test";
import { retryWindowOpen, sendTestPush, validatePushInput } from "../src/lib/line/push";
const input = { userId:"U"+"a".repeat(32), requestId:"123e4567-e89b-42d3-a456-426614174000", text:"ทดสอบ" };
test("validate recipients, text and idempotency key",()=>{
  assert.deepEqual(validatePushInput({...input,text:"  ทดสอบ  "}),input);
  assert.equal(validatePushInput({...input,userId:"@other-account"}),null);
  assert.equal(validatePushInput({...input,requestId:"not-uuid"}),null);
  assert.equal(validatePushInput({...input,text:" ".repeat(5)}),null);
  assert.equal(validatePushInput({...input,text:"x".repeat(5001)}),null);
  const now=Date.now();
  assert.equal(retryWindowOpen(new Date(now-60_000).toISOString(),now),true);
  assert.equal(retryWindowOpen(new Date(now-24*3600_000).toISOString(),now),false);
});
test("push retry uses identical request key and preserves LINE acceptance status",async()=>{
  const saved=globalThis.fetch;
  const bodies:unknown[]=[];
  let attempts=0;
  globalThis.fetch=async (url,init)=>{
    assert.equal(String(url),"https://api.line.me/v2/bot/message/push");
    const headers=new Headers(init?.headers);
    assert.equal(headers.get("X-Line-Retry-Key"),input.requestId);
    bodies.push(JSON.parse(init?.body as string));
    attempts++;
    if(attempts===1)throw new Error("connection lost");
    if(attempts===2)return Response.json({sentMessages:[{id:"msg-01"}]},{status:409,headers:{"x-line-accepted-request-id":"accepted-id"}});
    if(attempts===3)return Response.json({sentMessages:[{id:"msg-01"}]},{status:200,headers:{"x-line-request-id":"accepted-id"}});
    if(attempts===4)return new Response(null,{status:429});
    return new Response(null,{status:400});
  };
  try{
    assert.equal((await sendTestPush(input,"fake")).status,"unknown");
    const second=await sendTestPush(input,"fake");
    assert.equal(second.status,"accepted");
    assert.equal(second.lineRequestId,"accepted-id");
    assert.equal(second.lineMessageId,"msg-01");
    assert.deepEqual(bodies[0],bodies[1]);
    assert.deepEqual(bodies[0],{to:input.userId,messages:[{type:"text",text:"ทดสอบ"}]});
    assert.equal((await sendTestPush(input,"fake")).status,"accepted");
    assert.equal((await sendTestPush(input,"fake")).status,"unknown");
    assert.equal((await sendTestPush(input,"fake")).status,"failed");
  }finally{globalThis.fetch=saved;}
});
