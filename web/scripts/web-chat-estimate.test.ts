import assert from "node:assert/strict";
import test from "node:test";
import {demoCatalog,type Catalog} from "../src/lib/business-catalog";
import {projectCustomerCatalog} from "../src/lib/customer-catalog";
import {conversationFocus,focusedPublicRecord} from "../src/lib/web-chat/conversation";
import {webEstimate,wantsWebEstimate} from "../src/lib/web-chat/estimate";
const actual:Catalog={...demoCatalog,products:[...demoCatalog.products,{...demoCatalog.products[1],id:"tote-four",code:"BAG-004",name:"กระเป๋าโท้ทแบ็ก (Tote Bag)",description:"กระเป๋าทรงตั้ง หูจับยาวสำหรับสะพายไหล่",materialIds:["canvas-12"],materialRoles:{"canvas-12":"primary"},decorationIds:[],sizes:[{id:"m4",label:"M",dimensions:"35 × 40 ซม."},{id:"l4",label:"L",dimensions:"40 × 45 ซม."}],offers:[{sizeId:"m4",materialId:"canvas-12",price:"",moq:"",tiers:[{min:"50",max:"99",price:"105"},{min:"100",max:"299",price:"95"},{min:"300",max:"",price:"85"}]},{sizeId:"l4",materialId:"canvas-12",price:"120",moq:"50",tiers:[]}]}]};
const publicCatalog=projectCustomerCatalog(actual);
const customer=(body:string)=>({author:"customer",body}),ai=(body:string)=>({author:"ai",body});
const selected="สนใจ BAG-004 ไซซ์ M ผ้าแคนวาส 12 oz สีกรมท่า";
test("focus follows current customer product, not earlier model list, and remains bounded",()=>{
 const turns=[customer("มีสินค้าอะไรบ้าง"),ai("BAG-001, BAG-002, BAG-003, BAG-004"),customer(selected),ai("มีไซซ์ M กับ L")];
 const focus=conversationFocus(publicCatalog,"แบบที่คุยกัน ใส่ A4 ได้ไหม หูจับเป็นแบบไหน",turns);
 assert.equal(focus?.product.code,"BAG-004");assert.match(focusedPublicRecord(focus!.product)!.description,/หูจับยาว/);
 assert.equal(conversationFocus(publicCatalog,"BAG-003 ไซซ์ M",turns)?.product.code,"BAG-003");
 assert.equal(conversationFocus(publicCatalog,"BAG-999 ราคาเท่าไหร่",turns),null);
 assert.equal(conversationFocus(publicCatalog,"เทียบ BAG-001 กับ BAG-004",turns),null);
 assert.equal(conversationFocus(publicCatalog,"ราคาของแบบเดิม", [...turns,customer("ขอดูสินค้าทั้งหมด")]),null);
 const huge={...focus!.product,materials:Array.from({length:200},()=>({...focus!.product.materials[0],label:"ก".repeat(100)}))};
 assert(Buffer.byteLength(JSON.stringify(focusedPublicRecord(huge)),"utf8")<=3000);
});
test("exact current and multi-turn base estimate applies tier and MOQ",()=>{
 const turns=[customer(selected),ai("ต้องการจำนวนเท่าไหร่คะ")];
 for(const [qty,unit,total] of [[50,105,5250],[99,105,10395],[100,95,9500],[150,95,14250],[300,85,25500]]){
  const r=webEstimate(actual,publicCatalog,qty+" ใบ ราคาเท่าไหร่",turns);
  assert(!r.handoff);assert(r.text.includes(unit.toLocaleString("th-TH")+" บาท"));assert(r.text.includes(total.toLocaleString("th-TH")+" บาท"));assert.match(r.text,/ยังไม่ใช่ใบเสนอราคาจริง/);
 }
 assert.match(webEstimate(actual,publicCatalog,"49 ใบ ราคาเท่าไหร่",turns).text,/ยังไม่ถึงขั้นต่ำ/);
 assert.match(webEstimate(actual,publicCatalog,"ขั้นต่ำเท่าไหร่",turns).text,/ขั้นต่ำ 50/);
 assert(wantsWebEstimate("150 ใบค่ะ",[customer("ราคาเท่าไหร่"),ai("ต้องการจำนวนเท่าไหร่")]));
 assert(!wantsWebEstimate("หูจับเป็นแบบไหน",[customer("ราคาเท่าไหร่")]));
});
test("structured catalog draft is priced and routed for Owner approval",()=>{
 const draft="ขอใบเสนอราคา\nสินค้า: กระเป๋าโท้ทแบ็ก (Tote Bag) (BAG-004)\nไซซ์/ขนาด: M · 35 × 40 ซม.\nวัตถุดิบหลัก:\nแคนวาส · 12 oz / สี กรมท่า\nจำนวน: 150 หน่วย";
 const r=webEstimate(actual,publicCatalog,draft,[]);
 assert(r.handoff);assert.match(r.text,/14,250 บาท/);assert.match(r.text,/ยืนยันใบเสนอราคาจริง/);
});
test("missing, ambiguous or unsupported selections do not fabricate a total",()=>{
 const turns=[customer(selected)];
 for(const q of ["50–150 ใบ ราคาเท่าไหร่","50 ใบ หรือ 100 ใบ ราคาเท่าไหร่","ไม่เอา M เอา L ไซซ์ M 150 ใบ ราคาเท่าไหร่","ผ้าแคนวาส 10 oz 150 ใบ ราคาเท่าไหร่"]){const r=webEstimate(actual,publicCatalog,q,turns);assert.doesNotMatch(r.text,/บาท =/,q);assert.match(r.text,/ขอทราบ/,q);}
 const switched=webEstimate(actual,publicCatalog,"BAG-003 ราคาเท่าไหร่",turns);assert.doesNotMatch(switched.text,/บาท =/);
});
test("named linked decoration rule is priced separately; unknown embroidery is excluded",()=>{
 const r=webEstimate(actual,publicCatalog,"BAG-001 ไซซ์ M ผ้าดิบไม่ฟอก 8 oz จำนวน 150 ใบ สกรีน 1 สี ไม่เกิน A4 ราคาเท่าไหร่",[]);
 assert.match(r.text,/8,250 บาท/);assert.match(r.text,/4,500 บาท/);assert.match(r.text,/12,750 บาท/);
 const no=webEstimate(actual,publicCatalog,"BAG-002 ไซซ์ M แคนวาส 12 oz 150 ใบ ปักโลโก้ ราคาเท่าไหร่",[]);
 assert.match(no.text,/16,500 บาท/);assert.match(no.text,/ไม่รวมงานตกแต่ง/);
});

test("handoff policy: ordinary incomplete details do not pause the chat",async()=>{
 const {approvedModelHandoff,focusedSpecReply}=await import("../src/lib/web-chat/handoff");
 const {compactWebContext}=await import("../src/lib/web-chat/conversation");
 const p=publicCatalog.products.find(p=>p.code==="BAG-004")!;
 const r=focusedSpecReply("ถ้าเอาแบบที่คุยกัน สีกรมท่า ไซซ์ M ใส่เอกสาร A4 ได้ไหม แล้วหูจับเป็นแบบไหนคะ",p);
 assert(r);assert.match(r,/35 × 40/);assert.match(r,/หูจับยาว/);assert.match(r,/ช่องเปิดและตะเข็บ/);assert.doesNotMatch(r,/เจ้าของร้านกำลังตรวจสอบ/);
 assert(!approvedModelHandoff("หูจับยาวแค่ไหน","unverified_commitment"));
 assert(approvedModelHandoff("ขอคืนเงินเพราะได้รับสินค้าผิดแบบ","complaint"));
 assert(approvedModelHandoff("ยืนยันว่าจัดส่งทันไหม","unverified_commitment"));
 assert.equal(focusedSpecReply("ขอราคาและหูจับของแบบเดิม",p),null);
 const context=compactWebContext(JSON.stringify({business:{name:"ร้าน"},products:[{name:"OTHER"}],productIndex:[{name:"OTHER"}],materialLibrary:[{name:p.materials[0].label},{name:"OTHER"}],decorationLibrary:[]}),p);
 assert.equal(context.products.length,0);assert.equal(context.productIndex.length,0);assert.equal(context.materialLibrary.length,1);
});

test("natural Thai product shorthand, spoken quantities, and valid colors",()=>{
 const r=webEstimate(actual,publicCatalog,"กระเป๋าทรงแบน ไซซ์ M ผ้าดิบ 8 ออนซ์ สีธรรมชาติ หนึ่งร้อยห้าสิบใบ ราคาประเมินเท่าไหร่",[]);
 assert.match(r.text,/8,250 บาท/);assert.match(r.text,/ขั้นต่ำ 50/);assert.match(r.text,/ขั้นราคา 100/);
 const bad=webEstimate(actual,publicCatalog,"กระเป๋าทรงแบน ไซซ์ M ผ้าดิบ 8 ออนซ์ สีแดง 150 ใบ ราคาเท่าไหร่",[]);
 assert.match(bad.text,/สีที่ระบุยังไม่ตรง/);assert.doesNotMatch(bad.text,/บาท =/);
 const wrong=webEstimate(actual,publicCatalog,"BAG-004 ไซซ์ M ผ้าดิบ 12 ออนซ์ 150 ใบ ราคาเท่าไหร่",[]);
 assert.match(wrong.text,/ขอทราบ วัสดุ/);assert.doesNotMatch(wrong.text,/บาท =/);
});
test("explicit multiple size/material allocations use each verified price and tier",()=>{
 const r=webEstimate(actual,publicCatalog,"กระเป๋าทรงแบน ไซซ์ S ผ้าดิบ 8 ออนซ์ ห้าสิบใบ และไซซ์ L แคนวาส 12 ออนซ์ หนึ่งร้อยใบ สกรีน 1 สี ขนาด A4 ทุกใบ ขอประเมินราคา",[]);
 assert.match(r.text,/2,500 บาท/);assert.match(r.text,/11,500 บาท/);assert.match(r.text,/รวม 150 หน่วย: 14,000 บาท/);assert.match(r.text,/4,500 บาท/);assert.match(r.text,/18,500 บาท/);
 const ambiguous=webEstimate(actual,publicCatalog,"ทรงแบน S กับ L ผ้าดิบ 8 ออนซ์และแคนวาส 12 ออนซ์ รวม 150 ใบ ราคาเท่าไหร่",[]);
 assert.doesNotMatch(ambiguous.text,/บาท =/);
});
test("catalog mixed-size distribution validates total and does not infer missing material",()=>{
 const body="ขอใบเสนอราคา\nสินค้า: BAG-001\nไซซ์/ขนาด: S · 25 × 30 ซม., M · 30 × 35 ซม.\nวัตถุดิบหลัก: ผ้าดิบไม่ฟอก · 8 oz\nสีหลัก: ธรรมชาติ\nจำนวนแยกตามไซซ์:\nS · 25 × 30 ซม.: 50 หน่วย\nM · 30 × 35 ซม.: 100 หน่วย\nจำนวนรวม: 150 หน่วย";
 const r=webEstimate(actual,publicCatalog,body,[]);assert(r.handoff,r.text);assert.match(r.text,/รวม 150 หน่วย: 8,000 บาท/);
 const wrong=webEstimate(actual,publicCatalog,body.replace("จำนวนรวม: 150","จำนวนรวม: 149"),[]);assert.match(wrong.text,/ไม่ตรงกัน/);assert.doesNotMatch(wrong.text,/บาท =/);
});
test("registry uses shared core but refuses unsupported business template",async()=>{
 const {resolveBusinessHarness}=await import("../src/lib/ai/business-harness");
 const {aiAdminCorePolicy}=await import("../src/lib/ai/admin-core");
 const h=resolveBusinessHarness("make-to-order");assert(h);assert(h.modelPolicy.startsWith(aiAdminCorePolicy));assert.equal(h.estimate,webEstimate);
 for(const id of ["projects","classes","services","accommodation","rentals"] as const)assert.equal(resolveBusinessHarness(id),null);
});

test("common material after split quantity rows and contradictory decoration are handled safely",()=>{
 const r=webEstimate(actual,publicCatalog,"กระเป๋าทรงแบน S 50 ใบ และ M 100 ใบ ใช้ผ้าดิบ 8 oz ทั้งสองไซซ์ ราคาเท่าไหร่",[]);
 assert.match(r.text,/รวม 150 หน่วย: 8,000 บาท/);
 const bad=webEstimate(actual,publicCatalog,"BAG-001 ไซซ์ M ผ้าดิบ 8 oz 150 ใบ สกรีน 1 สี ไม่เกิน A4 แต่ขนาดจริง 30 × 40 ซม. ราคาเท่าไหร่",[]);
 assert.match(bad.text,/8,250 บาท/);assert.doesNotMatch(bad.text,/4,500 บาท/);
 const multi=webEstimate(actual,publicCatalog,"BAG-001 ไซซ์ S ผ้าดิบ 8 oz 50 ใบ และไซซ์ M ผ้าดิบ 8 oz 100 ใบ ขอราคาสกรีน 1 สี ขนาด 20 × 25 ซม. ทุกใบ",[]);
 assert.match(multi.text,/12,500 บาท/);
});

test("new zero or negative quantities never reuse old positive quantity; discounts go to Owner",()=>{
 const history=[customer("BAG-004 ไซซ์ M แคนวาส 12 oz จำนวน 150 ใบ"),ai("ราคาประเมิน")];
 for(const q of ["ถ้าเอา 0 ใบ ราคาเท่าไหร่","เปลี่ยนเป็น -50 ใบ ราคาเท่าไหร่"]){const r=webEstimate(actual,publicCatalog,q,history);assert.doesNotMatch(r.text,/บาท =/);}
 assert(wantsWebEstimate("ขอส่วนลดพิเศษหน่อยค่ะ"));assert(webEstimate(actual,publicCatalog,"ขอส่วนลดพิเศษหน่อยค่ะ",history).handoff);
});

test("a color correction continues the previous estimate without asking all specs again",()=>{
 const history=[customer("กระเป๋าซิปทรงซอง ไซซ์ M แคนวาส 12 oz สีแดง จำนวน 150 ใบ ราคาเท่าไหร่")];
 assert(wantsWebEstimate("เปลี่ยนเป็นสีดำค่ะ",history));
 for(const q of ["เปลี่ยนเป็นสีดำค่ะ","[ทดสอบสีต่อ] เปลี่ยนเป็นสีดำค่ะ","จากสีแดง เปลี่ยนเป็นสีดำค่ะ"]){
  const r=webEstimate(actual,publicCatalog,q,history);
  assert.match(r.text,/สี ดำ/);assert.match(r.text,/11,250 บาท/);assert(!r.handoff);
 }
 const r=webEstimate(actual,publicCatalog,"เปลี่ยนเป็นสีดำกับสีแดงค่ะ",history);
 assert.match(r.text,/สีที่เลือกได้/);assert.doesNotMatch(r.text,/11,250 บาท/);
});

test("web estimate uses base plus surcharge once, never archived final price",()=>{
 const c=structuredClone(actual),p=c.products.find(p=>p.id==="tote-four")!;
 p.basePricing={enabled:true,bases:[{sizeId:"m4",price:"300",moq:"50",tiers:[]}],surcharges:{"canvas-12":"20"}};
 const projected=projectCustomerCatalog(c),r=webEstimate(c,projected,"50 ใบ ราคาเท่าไหร่",[customer(selected)]);
 assert.match(r.text,/320 บาท/);assert.match(r.text,/16,000 บาท/);assert.doesNotMatch(r.text,/5,250 บาท/);
 p.basePricing.surcharges["canvas-12"]="";
 assert.doesNotMatch(webEstimate(c,projected,"50 ใบ ราคาเท่าไหร่",[customer(selected)]).text,/16,000 บาท|5,250 บาท/);
});
