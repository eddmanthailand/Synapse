import assert from "node:assert/strict";
import test from "node:test";
import {verifiedLineIdentity,webMessage,webSessionSeconds} from "../src/lib/web-chat/validation";
const now=1700000000000;
const line={iss:"https://access.line.me",aud:"test-channel",nonce:"request-nonce",exp:now/1000+100,sub:"U"+"a".repeat(32),name:"ลูกค้า"};
test("only verified LINE identity with unchanged nonce, audience and live expiry accepted",()=>{
 assert.equal(verifiedLineIdentity(line,"test-channel","request-nonce",now)?.lineUserId,line.sub);
 for(const bad of [{...line,iss:"https://evil.test"},{...line,aud:"other"},{...line,nonce:"wrong"},{...line,exp:now/1000},{...line,sub:"name-only"}])assert.equal(verifiedLineIdentity(bad,"test-channel","request-nonce",now),null);
});
test("90 day independent customer session",()=>assert.equal(webSessionSeconds,7776000));
test("message accepts only UUIDv4 and bounded nonblank text",()=>{
 const id="12345678-1234-4321-8123-123456789012";
 assert.deepEqual(webMessage({id,body:"  ขอใบเสนอราคา  "}),{id,body:"ขอใบเสนอราคา"});
 assert.equal(webMessage({id,body:"a".repeat(8001)}),null);
 assert.equal(webMessage({id,body:"  "}),null);
 assert.equal(webMessage({id:"bad-id",body:"hello"}),null);
});
