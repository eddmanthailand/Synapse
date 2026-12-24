import assert from "node:assert/strict";
import {test} from "node:test";
import {quoteCommand,quoteListReply,normalizeQuoteReply} from "../src/lib/owner-quote-command";
test("selected customer quote status uses direct read, cancellation requires explicit action",()=>{assert.deepEqual(quoteCommand("ช่วยตรวจว่าลูกค้าคนนี้มีคำขอประเมินราคาอะไรค้างอยู่บ้าง"),{kind:"read"});assert.deepEqual(quoteCommand("ยกเลิกคำขอประเมินราคา #12345678"),{kind:"change",status:"cancelled",reference:"12345678"});assert.equal(quoteCommand("ยกเลิกได้ไหม"),null);assert.equal(quoteCommand("คำขอประเมินวงเงิน กรุณาแบ่งส่ง"),null)});
test("old unknown quote is not counted as pending",()=>{const r=quoteListReply([{source_id:"12345678",status:"unknown",requested_at:"2026-12-24",body:"สินค้า: กระเป๋า\nจำนวนรวม: 300 ใบ"}]);assert.match(r,/ยังไม่มีคำขอที่ยืนยัน/);assert.match(r,/300 ใบ/);assert.match(r,/12345678/)});

test("natural Thai shorthand reads quotes; detail reports missing specs without guessing missing prices",()=>{assert.deepEqual(quoteCommand("คำขอประเมินของลูกค้า"),{kind:"read"});const r=quoteListReply([{source_id:"646171711838356022",status:"unknown",requested_at:"2026-12-24",body:"สินค้า: กระเป๋า\nวัตถุดิบหลัก: ขอคำแนะนำ\nสีหลัก: ขอคำแนะนำ\nจำนวนแยกตามไซซ์:\nM: 100 ใบ\nL: 200 ใบ\nจำนวนรวม: 300 ใบ"}]);assert.match(r,/วัตถุดิบหลัก และ สีหลัก/);assert.match(r,/M: 100 ใบ/);assert.match(r,/L: 200 ใบ/);assert.doesNotMatch(r,/unknown|pending|ไม่มีราคา/);});

test("model full reference and internal status are normalized to UI display",()=>{assert.equal(normalizeQuoteReply("646171711838356022 unknown",[{source_id:"646171711838356022"}]),"#38356022 ยังไม่ยืนยันสถานะ");assert.equal(normalizeQuoteReply("#646171711838356022 pending",[{source_id:"646171711838356022"}]),"#38356022 รอประเมินราคา");});
