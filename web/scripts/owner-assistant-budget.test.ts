import test from "node:test";
import assert from "node:assert/strict";
import {fitOwnerAssistantBudget,ownerContextScope,OWNER_ASSISTANT_MAX_MICROTHB} from "../src/lib/owner-assistant-budget";
const huge={message:"ข้อมูลธุรกิจ เวลาทำการ",documents:[],history:{recent:Array.from({length:24},()=>({role:"user",text:"ข้อมูลเก่า".repeat(90)})),olderOwnerExcerpts:[]},permanent:{profile:{name:"ร้านจริง",type:"รับสั่งทำ"},hours:{days:["09:00–18:00"]},products:Array.from({length:25},(_,i)=>({id:i,name:"สินค้า"+i,description:"รายละเอียด".repeat(80)})),materials:Array.from({length:25},()=>({name:"วัตถุดิบ".repeat(100)}))}};
test("scope excludes unrelated catalog for a business question before any paid model",()=>{
 assert.equal(ownerContextScope(huge.message),"business");
 const fit=fitOwnerAssistantBudget({data:huge,scope:"business",system:"กติกา".repeat(200),rate:40,multiplier:10});
 assert(fit);const input=JSON.parse(fit.input);
 assert.equal(input.message,huge.message);assert.equal(input.permanent.profile.name,"ร้านจริง");assert(input.permanent.hours);assert(!input.permanent.products);assert(fit.reserve<=OWNER_ASSISTANT_MAX_MICROTHB);assert(input.contextCoverage.omitted.includes("products"));
});
test("documents are never silently removed to pass credit cap",()=>{
 const data={...huge,documents:[{name:"ตัวอย่าง",text:"ข้อมูล".repeat(6000)}]};
 assert.equal(fitOwnerAssistantBudget({data,scope:"business",system:"กติกา",rate:40,multiplier:10}),null);
});
test("mixed intent retains context coverage and selected customer evidence",()=>{
 assert.equal(ownerContextScope("เปรียบเทียบราคากับลูกค้าคนนี้",{customer:true}),"mixed");
 const fit=fitOwnerAssistantBudget({data:{message:"ถามลูกค้า",documents:[],customerContext:{text:"ความต้องการจริง"},permanent:{profile:{name:"ร้าน"}}},scope:"customer",system:"กติกา",rate:40,multiplier:10});assert(fit);assert.equal(JSON.parse(fit.input).customerContext.text,"ความต้องการจริง");
});

test("large selected room context is narrowed without losing the exact request or customer evidence",()=>{
 const scope="customer",selectedRoom="web:target";
 const data={message:"ดูคำขอ #00000001",documents:[],history:{recent:Array.from({length:20},()=>({role:"assistant",text:"ประวัติ".repeat(300)}))},customerContext:{text:"ข้อความล่าสุด"},permanent:{profile:{name:"ร้าน"}},operationContext:{selectedRoom,quoteRequests:Array.from({length:15},(_,i)=>({source_id:String(i),displayReference:"#"+String(i).padStart(8,"0"),body:"รายละเอียดคำขอ".repeat(100),status:"pending"})),webRooms:Array.from({length:30},(_,i)=>({id:i===3?"target":String(i),name:"ลูกค้า".repeat(60)}))}};
 const fit=fitOwnerAssistantBudget({data,scope,system:"กฎ".repeat(1500),rate:40,multiplier:10});
 assert(fit);const input=JSON.parse(fit.input);assert.equal(input.operationContext.selectedRoom,selectedRoom);assert.equal(input.customerContext.text,"ข้อความล่าสุด");assert(input.operationContext.quoteRequests.some((q:{displayReference:string})=>q.displayReference==="#00000001"));assert(fit.reserve<=OWNER_ASSISTANT_MAX_MICROTHB);
});

test("vision tasks keep enough completion capacity even when context is compacted",()=>{
 const fit=fitOwnerAssistantBudget({data:{message:"read image",documents:[],plan:{intent:"analyze"}},scope:"mixed",system:"system",rate:40,multiplier:20,images:1,caps:{prompt:.1,completion:.3,request:0,image:.0001}});
 assert(fit);assert(fit.maxTokens>=4800);assert(fit.reserve<=OWNER_ASSISTANT_MAX_MICROTHB);
});
