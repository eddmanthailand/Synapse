import assert from "node:assert/strict";
import test from "node:test";
import {projectCustomerCatalog,emptyInquiry,buildInquiry,buildInquiryForSend,lineInquiryUrl} from "../src/lib/customer-catalog";
import {demoCatalog} from "../src/lib/business-catalog";
const product=projectCustomerCatalog(demoCatalog).products.find(p=>p.sizes.some(s=>s.label.includes("M")))!;
const medium=product.sizes.find(s=>s.label.includes("M"))!.id;
test("real customer scenario: 50 medium + 100 special size, without a note, remains sendable for assessment",()=>{
 const input={...emptyInquiry(),sizeIds:[medium,"custom"],sizeQuantities:{[medium]:"50",custom:"100"},decorationNotes:"เป็นแบบ uv dtf"};
 assert.equal(buildInquiry(product,input),null); // strict completeness check remains separate from inquiry sending
 const result=buildInquiryForSend(product,input);
 assert(result?.needsReview);assert.match(result.text,/จำนวนรวม: 150 หน่วย/);assert.match(result.text,/ขนาดพิเศษ \(ยังไม่ระบุขนาด\): 100 หน่วย/);assert.match(result.text,/uv dtf/);
 const url=lineInquiryUrl("@381nncre",result.text);assert(url?.startsWith("https://line.me/R/oaMessage/%40381nncre/?"));assert.equal(decodeURIComponent(url!.split("/?")[1]),result.text);
});
test("missing quantity can be copied but cannot submit invalid quantity",()=>{
 const input={...emptyInquiry(),sizeIds:[medium,"custom"],sizeQuantities:{[medium]:"50"}};
 assert(buildInquiry(product,input,true));assert.equal(buildInquiryForSend(product,input),null);
});
