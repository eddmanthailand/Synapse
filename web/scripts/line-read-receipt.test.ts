import assert from "node:assert/strict";
import {test} from "node:test";
import {markLineRead,validReadToken} from "../src/lib/line/read-receipt";
test("read token requires nonempty bounded string",()=>{assert.equal(validReadToken("abc-123"),true);assert.equal(validReadToken(""),false);assert.equal(validReadToken("a b"),false);assert.equal(validReadToken("x".repeat(1025)),false)});
test("mark as read calls exact LINE endpoint without sending a message",async()=>{
 const old=globalThis.fetch;let calls=0;
 globalThis.fetch=async(url,init)=>{calls++;assert.equal(String(url),"https://api.line.me/v2/bot/chat/markAsRead");assert.deepEqual(JSON.parse(String(init?.body)),{markAsReadToken:"test-read-token"});assert.equal(new Headers(init?.headers).get("Authorization"),"Bearer fake");return new Response(null,{status:calls===1?200:400})};
 try{assert.equal(await markLineRead(null,"fake"),false);assert.equal(await markLineRead("test-read-token",undefined),false);assert.equal(await markLineRead("test-read-token","fake"),true);assert.equal(await markLineRead("test-read-token","fake"),false);assert.equal(calls,2)}finally{globalThis.fetch=old}
});
