import assert from "node:assert/strict";
import test from "node:test";
import {senderLabel,staffDisplayName,defaultStaffName} from "../src/lib/web-chat/sender";
test("customer-visible labels distinguish owner, AI, system and customer",()=>{
 assert.equal(senderLabel("ai","แอดมินมนุษย์"),"AI Admin");
 assert.equal(senderLabel("system","fake"),"ระบบ");
 assert.equal(senderLabel("customer","fake"),"คุณ");
 assert.equal(senderLabel("owner",null),defaultStaffName);
 assert.equal(senderLabel("owner","พี่วินัย"),"พี่วินัย");
});
test("sender name rejects spoofed AI and hidden formatting",()=>{
 for(const v of ["AI Admin","AI admin ฝ่ายตอบ","ＡＩ Ａｄｍｉｎ","ระบบ","คุณ","\u202eabc","",null,"a".repeat(61)])assert.equal(staffDisplayName(v),null);
 assert.equal(staffDisplayName("  พี่วินัย  "),"พี่วินัย");
});
