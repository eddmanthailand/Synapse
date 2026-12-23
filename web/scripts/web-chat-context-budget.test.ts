import assert from "node:assert/strict";
import test from "node:test";
import {fitWebContext,webReservedMicros,webCreditReservationCap} from "../src/lib/web-chat/context-budget";
import {demoCatalog} from "../src/lib/business-catalog";
import {projectCustomerCatalog} from "../src/lib/customer-catalog";
import {mentionedProducts,focusedPublicRecord,compactWebContext} from "../src/lib/web-chat/conversation";
test("long Thai comparison trims older turns before the conservative 10 THB cap",()=>{
 const prompt="ก".repeat(4020);
 const products=mentionedProducts(projectCustomerCatalog(demoCatalog),"BAG-001 กับ BAG-002 ต่างกันอย่างไร");
 assert.equal(products.length,2);
 const comparisonProducts=products.map(p=>focusedPublicRecord(p,2000));
 const input={latest:"เปรียบเทียบ BAG-001 กับ BAG-002",focusedProduct:null,comparisonProducts,catalog:{business:{name:"ร้านทดสอบ",context:"ก".repeat(1200)},products:[{name:"OTHER"}],productCount:3,productIndex:[]},history:Array.from({length:8},(_,i)=>({who:i%2?"ai":"customer",text:"ข้อความเก่า "+i+" "+"ก".repeat(480)}))};
 assert(webReservedMicros(prompt,JSON.stringify(input),40,10,false)>webCreditReservationCap);
 const fit=fitWebContext(prompt,input,40,10);
 assert(fit);assert(fit.reserve<=webCreditReservationCap);assert(fit.historyCount<8);
 const parsed=JSON.parse(fit.user);assert.equal(parsed.latest,input.latest);assert.deepEqual(parsed.comparisonProducts,comparisonProducts);assert.equal(parsed.catalog.productCount,3);
 assert.equal(parsed.history.at(-1).text,input.history.at(-1)!.text);
 assert.equal(input.history.length,8);
 const compact=compactWebContext(JSON.stringify(input.catalog),null,products);assert.equal(compact.products.length,0);
});
test("duplicate latest is not sent twice; impossible cap fails safely",()=>{
 const input={latest:"ถามราคา",focusedProduct:null,comparisonProducts:[],catalog:{},history:[{who:"customer",text:"ถามราคา"}]};
 assert.equal(fitWebContext("กฎ",input,40,10)?.historyCount,0);
 assert.equal(fitWebContext("ก".repeat(10000),input,40,10),null);
});
