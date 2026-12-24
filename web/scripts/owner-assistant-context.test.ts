import test from "node:test";
import assert from "node:assert/strict";
import {acceptedChanges,makeAssistantFields,parseAssistantResult,validateAssistantContext,type AssistantContext} from "../src/lib/owner-assistant-context";
import {availabilityCommand,activeAvailability,validateAvailability,unknownReturnTime,availabilityFollowup} from "../src/lib/business-availability";
import {businessSchedule} from "../src/lib/ai/business-context";
import {emptyBusinessHours,dayForMode} from "../src/lib/business-hours";
test("draft may modify only eligible fields in the same current form, never save or modify stale values",()=>{
 const ctx:AssistantContext={kind:"product",target:"bag-1",title:"กระเป๋า",fields:makeAssistantFields("product",{name:"เดิม",description:"ข้อมูล",price:"100"})};
 assert(!ctx.fields.some(f=>f.key==="price"));
 const reply=parseAssistantResult({reply:"เสนอร่าง",changes:[{key:"name",value:"ใหม่"},{key:"price",value:"500"},{key:"name",value:"ซ้ำ"}]},ctx)!;
 assert.deepEqual(reply.changes,[{key:"name",label:"ชื่อสินค้า",before:"เดิม",value:"ใหม่"}]);
 assert.deepEqual(acceptedChanges(ctx,ctx,reply.changes),{name:"ใหม่"});
 assert.equal(acceptedChanges({...ctx,target:"bag-2"},ctx,reply.changes),null);
 assert.equal(acceptedChanges({...ctx,fields:makeAssistantFields("product",{name:"แก้แล้ว"})},ctx,reply.changes),null);
 assert.equal(validateAssistantContext({...ctx,fields:[{key:"price",label:"ราคา",value:"1"}]}),null);
});
test("temporary Thai availability interprets explicit commands and expiry in Bangkok",()=>{
 const now=new Date("2026-12-23T03:00:00Z");
 assert.deepEqual(availabilityCommand("วันนี้ไม่สะดวกถึงบ่ายสาม",now),{mode:"closed",until:"2026-12-23T08:00:00.000Z"});
 assert.deepEqual(availabilityCommand("ปิดร้าน 30 นาที",now),{mode:"closed",until:"2026-12-23T03:30:00.000Z"});
 assert.deepEqual(availabilityCommand("เปิดร้าน",now),{mode:"clear"});
 assert.equal(availabilityCommand("ปิดร้านถึง 09:00",now),"needs_time");
 assert.equal(availabilityCommand("อยากรู้วิธีเปิดร้าน",now),null);
 assert.equal(validateAvailability({mode:"open",until:"2026-12-25T08:00:00Z"},now),null);
 assert.equal(activeAvailability({mode:"closed",until_at:"2026-12-23T02:59:00Z"},now),null);
});
test("active temporary closure overrides regular opening, then original schedule resumes",()=>{
 const w=emptyBusinessHours();w.days[2]=dayForMode("all_day");
 const profile={hours_weekly:JSON.stringify(w),holiday_calendar:'{"2026":[]}'};
 const now=new Date("2026-12-23T03:00:00Z"),override={mode:"closed" as const,until:"2026-12-23T04:00:00Z"};
 assert.equal(businessSchedule(profile,"เข้าไปที่ร้านตอนนี้ได้ไหม",now,override).nowStatus,"ไม่สะดวกพบลูกค้าชั่วคราว");
 assert.equal(businessSchedule(profile,"เข้าไปที่ร้านตอนนี้ได้ไหม",new Date("2026-12-23T04:00:00Z"),override).nowStatus,"เปิดตามตาราง");
});

test("unknown return remains closed until explicit reopen; rejects indefinite opening",()=>{
 const now=new Date("2026-12-23T03:00:00Z");
 assert.deepEqual(availabilityCommand("ปิดร้านจนกว่าจะเปิดเอง",now),{mode:"closed",until:null});
 assert(unknownReturnTime("ยังไม่แน่ใจว่าจะกลับมาเมื่อไหร่"));
 assert.deepEqual(validateAvailability({mode:"closed",until:null},now),{mode:"closed",until:null});
 assert.equal(validateAvailability({mode:"open",until:null},now),null);
 assert.deepEqual(activeAvailability({mode:"closed",until_at:null},new Date("2027-01-01T12:00:00Z")),{mode:"closed",until:null});
 const profile={hours_weekly:JSON.stringify(emptyBusinessHours()),holiday_calendar:"{}"};
 const result=businessSchedule(profile,"เข้าไปที่ร้านได้ไหม",now,{mode:"closed",until:null});
 assert.equal(result.nowStatus,"ไม่สะดวกพบลูกค้าชั่วคราว");assert.match(result.temporary?.afterExpiry??"",/ยังไม่ทราบ/);assert.equal(result.temporary?.until,null);
 assert.deepEqual(availabilityCommand("กลับมาแล้ว",now),{mode:"clear"});
});

test("temporary closure follow-up accepts undecided time and never falls through to paid AI",()=>{
 const now=new Date("2026-12-24T12:00:00Z");
 assert(unknownReturnTime("ยังไม่กำหนดเวลากลับ"));
 assert.deepEqual(availabilityFollowup("ยังไม่กำหนดเวลากลับ","closed",now),{mode:"closed",until:null});
 assert.deepEqual(availabilityCommand("ปิดร้านชั่วคราว ยังไม่กำหนดเวลากลับ",now),{mode:"closed",until:null});
 assert.deepEqual(availabilityFollowup("ประมาณสองทุ่ม","closed",now),{mode:"closed",until:"2026-12-24T13:00:00.000Z"});
 assert.deepEqual(availabilityFollowup("20.30","open",now),{mode:"open",until:"2026-12-24T13:30:00.000Z"});
 assert.equal(availabilityFollowup("ไม่รู้เรื่องเวลา","closed",now),"needs_time");
 assert.equal(availabilityFollowup("ยกเลิก","closed",now),"cancel");
});
