import assert from "node:assert/strict";
import test from "node:test";
import {buildCatalogFlex,catalogFlexIntro,explicitlyAllProducts,selectCatalogProducts,wantsCatalog} from "../src/lib/line/catalog-flex";
import {projectCustomerCatalog,type CustomerCatalog} from "../src/lib/customer-catalog";
import {demoCatalog} from "../src/lib/business-catalog";
import {allowedPublicImage} from "../src/lib/catalog/public-test";
import {jpegDimensions} from "../src/lib/catalog/jpeg";
import {testCatalogPathFor,publicCatalogImageUrl,testCatalogUrl} from "../src/lib/catalog/public-url";
const imageId="11111111-1111-4111-8111-111111111111";
const catalog=projectCustomerCatalog({...demoCatalog,products:demoCatalog.products.map((p,i)=>i===0?{...p,images:[{id:imageId,originalMime:"image/webp",width:300,height:300}]}:p)},{name:"ร้านทดสอบ"});
const first=catalog.products[0];
test("catalog/image request recognized; pricing remains handled separately",()=>{
 assert(wantsCatalog("มีรูปไหมครับ"));assert(wantsCatalog("มีกระเป๋าแบบไหนบ้างครับ"));assert(wantsCatalog("ขอดูทรงแบน"));assert(!wantsCatalog("สวัสดีครับ"));assert(!wantsCatalog("รูปแบบการชำระเงิน"));
});
test("broad requests always produce one compact catalog card with the actual count, not a product carousel",()=>{
 for(const request of ["ขอดูสินค้าทั้งหมดครับ","มีกระเป๋าแบบไหนบ้างครับ","แค็ตตาล็อก"]){
  assert(explicitlyAllProducts(request));const flex=buildCatalogFlex(catalog,new Set([imageId]),request,{mode:"products",productIds:catalog.products.map(p=>p.id)});
  assert.equal(flex?.contents.type,"bubble");assert.equal(flex?.contents.size,"kilo");assert.match(JSON.stringify(flex),new RegExp(catalog.products.length+" แบบให้เลือก"));assert.match(JSON.stringify(flex),/ดูสินค้าทั้งหมด/);assert(!JSON.stringify(flex).includes("?product="));assert.match(catalogFlexIntro(flex!),/ทั้งหมด/);
 }
});
test("a named product or code produces one small image card, no full specifications or second footer button",()=>{
 assert(allowedPublicImage(catalog,imageId));assert(!allowedPublicImage(catalog,"not-allowed"));
 const flex=buildCatalogFlex(catalog,new Set([imageId]),"ขอดูสินค้า "+first.code);
 const json=JSON.stringify(flex);assert.equal(flex?.contents.type,"bubble");assert.equal(flex?.contents.size,"kilo");
 assert.match(json,/format=jpeg/);assert.match(json,/\"aspectRatio\":\"3:2\"/);assert.match(json,/ดูรายละเอียด/);assert.match(json,/https:\/\/synapse.cmidcoteam.workers.dev\/catalog\/test\/make-to-order\?product=/);
 assert.doesNotMatch(json,/referencePrice|originalMime|service_role|ไซซ์ ·|วัสดุ ·/);
 assert.equal((flex?.contents.footer as {contents:unknown[]}).contents.length,1);
 assert(!JSON.stringify(buildCatalogFlex(catalog,new Set(),"ขอดูสินค้า "+first.code)).includes("format=jpeg"));
 assert.equal(jpegDimensions(new Uint8Array([255,216,255,0])),null);
});
test("category suggestions use only real published IDs, limit to 3 and offer a compact view-all button",()=>{
 const larger:CustomerCatalog={...catalog,products:[...catalog.products,...[1,2,3].map(n=>({...first,id:"fixture-extra-"+n,code:"EXTRA-"+n,name:"ตัวอย่าง "+n}))]};
 const ids=larger.products.map(p=>p.id);
 const flex=buildCatalogFlex(larger,new Set([imageId]),"ขอดูประเภทที่เหมาะกับงานอีเวนต์",{mode:"products",productIds:["invented",...ids,ids[0]]});
 assert.equal(flex?.contents.type,"carousel");assert.equal((flex?.contents.contents as unknown[]).length,3);
 assert.equal(flex?.quickReply?.items[0].action.uri,testCatalogUrl);assert.equal(flex?.quickReply?.items[0].action.label,"ดูสินค้าทั้งหมด");assert(!JSON.stringify(flex).includes("invented"));
 const none=buildCatalogFlex(larger,new Set(),"มีรูปไหมครับ",{mode:"products",productIds:["invented"]});
 assert.equal(none?.contents.type,"bubble");assert.match(JSON.stringify(none),/แค็ตตาล็อกสินค้า/);
 assert.equal(selectCatalogProducts(larger,"ขอดูสินค้า "+first.code,{mode:"products",productIds:ids}).length,1);
});
test("stable test routes follow the form, not the editable shop name",()=>{
 assert.equal(testCatalogPathFor("make-to-order"),"/catalog/test/make-to-order");assert.equal(testCatalogPathFor("services"),"/catalog/test/services");assert.match(publicCatalogImageUrl("id","jpeg"),/\/api\/catalog\/test\/make-to-order\/image/);
});
