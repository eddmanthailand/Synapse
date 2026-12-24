import test from "node:test";
import assert from "node:assert/strict";
import {proposalVisualPlan,replyVisualPlan,visualSteps} from "../src/lib/owner-visual-action";
test("visual plan uses actual validated proposal without sending or saving",()=>{
 const plan=proposalVisualPlan({area:"profile",title:"แก้ข้อมูลธุรกิจ",version:null,action:{kind:"profile",patch:{name:"ใหม่"}},changes:[{label:"ชื่อร้าน",before:"เดิม",after:"ใหม่"}]});
 assert.equal(plan.path,"/admin/business-form-preview#section-0");assert.deepEqual(plan.fields,[{label:"ชื่อร้าน",before:"เดิม",after:"ใหม่",key:"name",targetPath:"/admin/business-form-preview#section-0"}]);
 assert.equal(visualSteps("preview",plan.verb)[2].state,"waiting");
 assert.equal(visualSteps("executing",plan.verb)[2].state,"active");
 assert.equal(visualSteps("failed",plan.verb)[2].state,"failed");
 assert.equal(visualSteps("complete",plan.verb)[2].state,"done");
});
test("customer preview binds exact channel and identity",()=>{
 const p=replyVisualPlan({userId:"123",channel:"web",text:"ข้อความทดสอบ",label:"ลูกค้าทดสอบ"});
 assert.equal(p.path,"/admin/customer-chat-preview?channel=web&customer=123");
 assert.equal(p.fields[0].after,"ข้อความทดสอบ");assert.equal(p.verb,"ส่งข้อความ");
});

test("exact manager link accepts only official chat host",async()=>{
 const {validLineManagerLink}=await import("../src/lib/owner-chat-profile");
 const url="https://chat.line.biz/U"+"a".repeat(32)+"/chat/U"+"b".repeat(32);
 assert.equal(validLineManagerLink(url),url);
 assert.equal(validLineManagerLink(url+"?bad=1"),null);
 assert.equal(validLineManagerLink(url.replace("chat.line.biz","chat.line.biz.evil.example")),null);
});

test("operation playback routes to the exact supported screen",()=>{
 const action={area:"operation" as const,version:"v",title:"ตั้งค่า",changes:[{label:"สถานะ",before:true,after:false}]};
 assert.equal(proposalVisualPlan({...action,action:{kind:"operation",patch:{operation:"catalog_publication",enabled:false}}}).path,"/admin/business-showcase-preview");
 assert.equal(proposalVisualPlan({...action,action:{kind:"operation",patch:{operation:"web_waiting",customerId:"abc"}}}).path,"/admin/customer-chat-preview?channel=web&customer=abc");
});

test("staff operation visual preview navigates to staff directory",()=>{
 const p=proposalVisualPlan({action:{kind:"operation",patch:{operation:"staff_edit",id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",patch:{enabled:false}}},area:"operation",version:"test",title:"staff",changes:[{label:"Status",before:"active",after:"paused"}]});
 assert.equal(p.path,"/admin/staff-preview");assert.equal(p.fields.length,1);
});
