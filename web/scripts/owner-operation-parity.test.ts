import test from "node:test";import assert from "node:assert/strict";
import {parseOwnerOperation,directOwnerOperation} from "../src/lib/owner-operation";
import {propose,type Snapshot} from "../src/lib/owner-assistant-actions";
import {demoCatalog,type Catalog} from "../src/lib/business-catalog";
import {emptyBusinessHours,dayForMode} from "../src/lib/business-hours";
import {customerSearchCommand,filterOwnerCustomers,creditHistorySummary,catalogLinkCommand} from "../src/lib/owner-read-actions";
import {ownerNavigationCommand} from "../src/lib/owner-capabilities";
import type {Customer} from "../src/lib/owner-customers";
const uuid="11111111-1111-4111-8111-111111111111",line="U"+"a".repeat(32);
const source=():Snapshot=>{const hours=emptyBusinessHours();hours.days[0]=dayForMode("open");return {profile:{data:{name:"ร้าน",hours_weekly:JSON.stringify(hours),holiday_calendar:'{"2026":["2026-12-31"]}'},updated_at:"v1"},catalog:{data:structuredClone(demoCatalog),updated_at:"v2"}}};
test("whitelisted owner controls validate channel-specific identities and reject arbitrary paths/keys",()=>{
 assert.deepEqual(parseOwnerOperation({operation:"web_waiting",customerId:uuid,waiting:true}),{operation:"web_waiting",customerId:uuid,waiting:true});
 assert.equal(parseOwnerOperation({operation:"line_control",userId:line,enabled:false}).operation,"line_control");
 assert.equal(parseOwnerOperation({operation:"crm_link",channel:"web",identityKey:uuid,customerId:uuid}).operation,"crm_link");
 assert.equal(parseOwnerOperation({operation:"web_sender",displayName:"เพ็ญ"}).operation,"web_sender");
 for(const raw of [{operation:"catalog_publication",enabled:"true"},{operation:"web_waiting",customerId:line,waiting:false},{operation:"line_control",userId:uuid,enabled:false},{operation:"crm_link",channel:"line",identityKey:uuid,customerId:uuid},{operation:"catalog_publication",enabled:true,url:"https://elsewhere.invalid"},{operation:"delete",id:uuid}])assert.throws(()=>parseOwnerOperation(raw));
});
test("only direct commands create a proposal, no question or unselected room",()=>{
 assert.deepEqual(directOwnerOperation("ช่วยเปิดเผยแพร่แค็ตตาล็อก"),{operation:"catalog_publication",enabled:true});
 assert.deepEqual(directOwnerOperation("ปิด AI Admin ห้องนี้","web:"+uuid),{operation:"web_waiting",customerId:uuid,waiting:true});
 assert.deepEqual(directOwnerOperation("เปิด AI Admin ห้องนี้",line),{operation:"line_control",userId:line,enabled:true});
 assert.equal(directOwnerOperation("ปิด AI Admin ห้องนี้"),null);assert.equal(directOwnerOperation("ปิดเผยแพร่แค็ตตาล็อกได้ไหม"),null);
});
test("weekly copy, special-date save/removal, holiday year preserve unrelated data",()=>{
 const s=source(),r=propose(s,{kind:"hours_copy",day:0});assert.equal(r.proposal.version,"v1");
 const h=JSON.parse((r.next as Record<string,string>).hours_weekly);assert(h.days.every((d:{mode:string})=>d.mode==="open"));
 const special=propose(s,{kind:"hours_exception",date:"2027-01-02",hours:dayForMode("appointment")});assert.equal(JSON.parse((special.next as Record<string,string>).hours_weekly).exceptions[0].date,"2027-01-02");
 const next={...s,profile:{data:special.next as Record<string,string>,updated_at:"v3"}};
 const removed=propose(next,{kind:"hours_exception",date:"2027-01-02",remove:true});assert.equal(JSON.parse((removed.next as Record<string,string>).hours_weekly).exceptions.length,0);
 const holiday=propose(s,{kind:"holiday_year",year:2027,dates:["2027-01-01"]});assert.deepEqual(JSON.parse((holiday.next as Record<string,string>).holiday_calendar),{"2026":["2026-12-31"],"2027":["2027-01-01"]});
 assert.throws(()=>propose(s,{kind:"holiday_year",year:2027,dates:["2026-01-01"]}));assert.throws(()=>propose(s,{kind:"hours_exception",date:"2027-02-30",hours:dayForMode("closed")}));
});
test("media reorder/removal cannot reuse another item or invent image metadata",()=>{
 const s=source(),asset=(id:string)=>({id,originalMime:"image/webp" as const,width:100,height:100});
 const p=s.catalog.data.products[0];p.images=[asset(uuid),asset("22222222-2222-4222-8222-222222222222")];const before=structuredClone(p);
 const reorder=propose(s,{kind:"catalog_media",target:"product",id:p.id,imageIds:[p.images[1].id]});
 assert.deepEqual((reorder.next as Catalog).products[0].images,[p.images[1]]);assert.deepEqual(p,before);
 assert.throws(()=>propose(s,{kind:"catalog_media",target:"product",id:p.id,imageIds:["33333333-3333-4333-8333-333333333333"]}));
});
test("customer lookup and credit summary use real fields and settled costs only",()=>{
 const rows=[{id:uuid,display_name:"สมชาย",company:"ตัวอย่าง",phone:"08-1234-5678",email:"x@example.invalid"}] as Customer[];
 assert.equal(customerSearchCommand("ช่วยค้นหาลูกค้าชื่อ สมชายให้หน่อย"),"สมชาย");assert.equal(filterOwnerCustomers(rows,"0812345678").length,1);
 assert.equal(filterOwnerCustomers(rows,"คนละคน").length,0);
 const summary=creditHistorySummary({usage:[{feature:"owner_assistant",status:"settled",charged_microthb:304370},{feature:"owner_assistant",status:"reserved",charged_microthb:9945200},{feature:"chat_reply",status:"review",charged_microthb:null}]});
 assert.match(summary,/0.30437/);assert.doesNotMatch(summary,/9.9452/);assert.match(summary,/รอตรวจสอบ 1/);
 assert(catalogLinkCommand("ขอลิงก์ลูกค้า"));
});
test("deep links open the exact existing submenu rather than vague top-level menu",()=>{
 assert.equal(ownerNavigationCommand("เปิดขั้นตอนการทำงาน")?.path,"/admin/business-form-preview#section-3");
 assert.equal(ownerNavigationCommand("เปิดคลังงานตกแต่ง")?.path,"/admin/business-catalog-preview?view=decorations");
 assert.equal(ownerNavigationCommand("เปิดการใช้ AI")?.path,"/admin/ai-credit-preview?tab=usage");
});

import {imageFormPreferences} from "../src/lib/owner-image-generation";
test("image options use available controls and never substitute a greater explicit budget",()=>{
 assert.deepEqual(imageFormPreferences("สร้างภาพ คุณภาพ high อัตราส่วน 4:5 พื้นหลังโปร่งใส งบไม่เกิน 10 บาท"),{quality:"high",ratio:"4:5",background:"transparent",budget:10});
 assert.equal(imageFormPreferences("สร้างภาพ งบ 0 บาท").budget,0);
 assert.equal(imageFormPreferences("สร้างภาพ งบ 101 บาท").budget,0);
 assert.deepEqual(directOwnerOperation("หยุดเผยแพร่แค็ตตาล็อก"),{operation:"catalog_publication",enabled:false});
});
