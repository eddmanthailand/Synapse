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
