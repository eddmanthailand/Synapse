import test from "node:test";
import assert from "node:assert/strict";
import {wantsBusinessOverview,businessOverview} from "../src/lib/owner-business-overview";
test("business overview works from any page and does not intercept modifications",()=>{
 assert(wantsBusinessOverview("การตั้งค่าข้อมูลธุรกิจ ของร้านนี้เป็นยังไงบ้าง"));
 assert(wantsBusinessOverview("ช่วยสรุปข้อมูลธุรกิจ"));
 assert(!wantsBusinessOverview("แก้ข้อมูลธุรกิจให้หน่อย"));
 assert(!wantsBusinessOverview("ลูกค้าคนนี้มีคำขอประเมินอะไรบ้าง"));
 const answer=businessOverview({name:"ร้านทดสอบ",type:"รับสั่งทำ",ai_preliminary_estimates:"off"});
 assert.match(answer,/ร้านทดสอบ/);assert.match(answer,/แจ้งราคาประเมินอัตโนมัติ: ปิด/);assert.match(answer,/ยังไม่ได้บันทึก/);
});
