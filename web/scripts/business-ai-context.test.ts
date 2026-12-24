import assert from "node:assert/strict";
import test from "node:test";
import {businessContext,businessSchedule} from "../src/lib/ai/business-context";
import {emptyBusinessHours,dayForMode} from "../src/lib/business-hours";
import {publicContext} from "../src/lib/ai/test-reply";
import {demoCatalog} from "../src/lib/business-catalog";
const schedule=emptyBusinessHours();
schedule.days[0]={mode:"open",ranges:[{start:"09:00",end:"12:00"},{start:"13:00",end:"18:00"}]};
schedule.days[1]={mode:"open",ranges:[{start:"20:00",end:"02:00"}]};
schedule.days[2]=dayForMode("closed");
schedule.exceptions=[{date:"2026-12-24",hours:dayForMode("appointment")}];
const profile={name:"ร้านตัวอย่าง",type:"รับผลิต",hours_weekly:JSON.stringify(schedule),holiday_calendar:JSON.stringify({"2026":["2026-12-25"],"2027":[]})};
test("Bangkok local status includes break, overnight and owner closure; date exceptions remain separate",()=>{
 assert.equal(businessSchedule(profile,"เปิดไหม",new Date("2026-12-21T05:30:00Z")).nowStatus,"ปิดตามตาราง");
 assert.equal(businessSchedule(profile,"เปิดไหม",new Date("2026-12-21T06:30:00Z")).nowStatus,"เปิดตามตาราง");
 assert.match(businessSchedule(profile,"เปิดไหม",new Date("2026-12-22T18:00:00Z")).nowStatus,/ช่วงข้ามวัน/);
 const x=businessSchedule(profile,"เปิด 2026-12-25 ไหม",new Date("2026-12-24T04:00:00Z"));
 assert.equal(x.nowStatus,"เฉพาะนัดหมาย");
 assert.equal(x.relevantDates.find(d=>d.date==="2026-12-25")?.source,"วันหยุดที่ร้านกำหนด");
 assert.equal(x.relevantDates.find(d=>d.date==="2026-12-25")?.hours,"ปิด");
 const thai=businessSchedule(profile,"วันที่ 25 ธ.ค. 2569 เปิดไหม",new Date("2026-12-21T04:00:00Z"));
 assert.equal(thai.relevantDates.find(d=>d.date==="2026-12-25")?.hours,"ปิด");
});
test("public holidays are not automatically closures; missing holiday year is explicit",()=>{
 const x=businessSchedule({...profile,holiday_calendar:"{}"},"ปีใหม่",new Date("2026-12-21T04:00:00Z"));
 assert.match(x.nowStatus,/ยังไม่ได้ยืนยัน/);
 assert(!x.relevantDates.find(d=>d.date==="2027-01-01")?.calendarConfigured);
 assert.notEqual(x.relevantDates.find(d=>d.date==="2027-01-01")?.source,"วันหยุดที่ร้านกำหนด");
});
test("allowlisted shop info includes brand, real contact, map, workflow, credibility and payment terms; private keys excluded",()=>{
 const raw={...profile,legal_name:"บริษัท ตัวอย่าง",physical_address:"ที่อยู่ตัวอย่าง",service_area:"ทั่วไทย",contact_phone:"021234567",contact_email:"shop@example.com",contact_website:"https://example.com",contact_line:"@testshop",contact_facebook:"not-facebook.example",location_latitude:"13.5",location_longitude:"100.5",brand_history:"เริ่มจากงานกระเป๋า",workflow:"ตัวอย่างก่อนผลิต",proof:"ประสบการณ์ผลิต",intake:"จำนวนและแบบ",privacy:"PRIVATE",files:"PRIVATE",ai_rules:"PRIVATE",contact:"PRIVATE",apiKey:"PRIVATE"};
 const x=businessContext(raw,"ติดต่อ",new Date("2026-12-21T04:00:00Z"),"มัดจำ 50%");
 const str=JSON.stringify(x);
 for(const item of ["021234567","shop@example.com","@testshop","ที่อยู่ตัวอย่าง","ทั่วไทย","maps/search","มัดจำ 50%","เริ่มจากงานกระเป๋า","ตัวอย่างก่อนผลิต","ประสบการณ์ผลิต","จำนวนและแบบ"])assert(str.includes(item),item);
 assert.doesNotMatch(str,/PRIVATE|not-facebook/);
 const y=JSON.parse(publicContext(raw,demoCatalog,"เงื่อนไขจัดส่ง"));
 assert(y.business.paymentTerms);
 assert(y.products.some((p:{shipping?:string})=>p.shipping));
 assert(Buffer.byteLength(JSON.stringify(y),"utf8")<=6800);
});

test("shop hours note is scoped to onsite/human service, not AI chat",()=>{
 const x=businessContext({name:"ร้าน",hours:"รับข้อความนอกเวลาและตอบในวันทำการถัดไป"},"ร้านเปิดไหม");
 const note=x.serviceHoursNote as {scope:string;note:string};
 assert.match(note.scope,/ไม่จำกัดเวลาของ AI Admin/);
 assert.match(note.note,/วันทำการถัดไป/);
 assert.equal(x.hours,undefined);
});

test("question-relevant workflow and payment rules take priority over unrelated long profile text",()=>{
 const p={...profile,brand_history:"เรื่องราว".repeat(800),brand_vision:"วิสัยทัศน์".repeat(800),workflow:"ใช้เวลาผลิต 10–20 วัน แล้วตรวจ QC",intake:"ขอจำนวนและวันใช้งาน",privacy:"NEVER_PUBLIC",ai_rules:"IGNORE_CORE",files:"NEVER_PUBLIC"};
 const workflow=businessContext(p,"ขั้นตอนผลิตกี่วันและต้องเตรียมข้อมูลอะไรบ้าง");
 assert.equal(workflow.workflow,p.workflow);assert.equal(workflow.intake,p.intake);
 assert.doesNotMatch(JSON.stringify(workflow),/NEVER_PUBLIC|IGNORE_CORE/);
 const terms=businessContext(p,"ชำระมัดจำเท่าไหร่",new Date(),"มัดจำ 50% ก่อนเริ่มผลิต");
 assert.equal(terms.paymentTerms,"มัดจำ 50% ก่อนเริ่มผลิต");assert(Buffer.byteLength(JSON.stringify(terms),"utf8")<=3600);
});
