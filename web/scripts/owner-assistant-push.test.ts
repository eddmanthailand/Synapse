import assert from "node:assert/strict";
import test from "node:test";
import {validatePushEndpoint,validatePushSubscription,sendOwnerDevicePush} from "../src/lib/owner-assistant-notifications";
import {readFileSync} from "node:fs";
const b64=(raw:ArrayBuffer|Uint8Array)=>Buffer.from(raw as ArrayBuffer).toString("base64url");
test("push device endpoint validation blocks arbitrary network targets and malformed keys",()=>{
 assert.equal(validatePushEndpoint("https://fcm.googleapis.com/fcm/send/example"),"https://fcm.googleapis.com/fcm/send/example");
 for(const e of ["http://fcm.googleapis.com/a","https://fcm.googleapis.com.evil.example/a","https://127.0.0.1/a","https://user@fcm.googleapis.com/a","https://fcm.googleapis.com:8443/a"])assert.equal(validatePushEndpoint(e),null);
 assert.equal(validatePushSubscription({endpoint:"https://fcm.googleapis.com/a",keys:{auth:"x",p256dh:"x"}}),null);
});
test("builds encrypted VAPID push payload using ephemeral keys, no network",async()=>{
 const vapid=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
 const recipient=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
 process.env.SYNAPSE_OWNER_PUSH_PUBLIC_KEY=b64(await crypto.subtle.exportKey("raw",vapid.publicKey));
 process.env.SYNAPSE_OWNER_PUSH_PRIVATE_KEY=(await crypto.subtle.exportKey("jwk",vapid.privateKey)).d!;
 process.env.SYNAPSE_OWNER_PUSH_SUBJECT="mailto:example@example.com";
 const subscription={endpoint:"https://fcm.googleapis.com/fcm/send/example",expirationTime:null,keys:{auth:b64(crypto.getRandomValues(new Uint8Array(16))),p256dh:b64(await crypto.subtle.exportKey("raw",recipient.publicKey))}};
 assert(validatePushSubscription(subscription));
 const old=globalThis.fetch;let sent=0;
 globalThis.fetch=async(input,init)=>{sent++;assert.equal(input,subscription.endpoint);assert.equal(init?.redirect,"error");assert.equal(new Headers(init?.headers).get("content-encoding"),"aes128gcm");assert.match(new Headers(init?.headers).get("authorization")??"",/^vapid /i);assert(init?.body instanceof Uint8Array);return new Response(null,{status:202});};
 try{assert.equal(await sendOwnerDevicePush(subscription,crypto.randomUUID()),"accepted");assert.equal(sent,1);}finally{globalThis.fetch=old;delete process.env.SYNAPSE_OWNER_PUSH_PUBLIC_KEY;delete process.env.SYNAPSE_OWNER_PUSH_PRIVATE_KEY;delete process.env.SYNAPSE_OWNER_PUSH_SUBJECT;}
});
test("app manifest launches scoped authenticated assistant and both icons exist",()=>{
 const m=JSON.parse(readFileSync("public/assistant/manifest.webmanifest","utf8"));
 assert.equal(m.start_url,"/admin/owner-assistant-mobile");assert.equal(m.scope,m.start_url);assert.equal(m.display,"standalone");
 for(const icon of m.icons){const png=readFileSync("public"+icon.src);assert.equal(png.readUInt32BE(16),Number(icon.sizes.split("x")[0]));}
 assert(!readFileSync("public/owner-assistant-sw.js","utf8").includes('addEventListener("fetch"'));
});
