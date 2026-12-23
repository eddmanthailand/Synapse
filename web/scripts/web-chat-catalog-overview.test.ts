import assert from "node:assert/strict";
import test from "node:test";
import {wantsWholeWebCatalog,webCatalogOverview} from "../src/lib/web-chat/catalog-overview";
import {projectCustomerCatalog} from "../src/lib/customer-catalog";
import {demoCatalog} from "../src/lib/business-catalog";
import {publicContext} from "../src/lib/ai/test-reply";

test("unfiltered catalog requests use the actual published product count and list",()=>{
 assert(wantsWholeWebCatalog("[ทดสอบ localhost] ร้านนี้ผลิตกระเป๋าผ้าแบบไหนได้บ้างคะ"));
 assert(wantsWholeWebCatalog("ขอดูสินค้าทั้งหมดค่ะ"));
 assert(wantsWholeWebCatalog("ร้านนี้มีสินค้าอะไรบ้าง"));
 for(const q of ["กระเป๋าผ้าแคนวาสแบบไหนบ้าง","BAG-003 ราคาเท่าไหร่","ขอแนะนำกระเป๋าสำหรับเด็ก","สินค้าแบบไหนเหมาะกับงานวิ่ง","สินค้าทั้งหมดราคาเท่าไหร่"]){assert(!wantsWholeWebCatalog(q),q);}
 const catalog=projectCustomerCatalog(demoCatalog);
 const reply=webCatalogOverview(catalog);
 assert.match(reply,new RegExp("มี "+catalog.products.length+" แบบ"));
 for(const p of catalog.products)assert(reply.includes(p.name));
 const huge={...catalog,products:Array.from({length:100},(_,i)=>({...catalog.products[0],name:"ตัวอย่างสินค้า "+i+" "+"ยาว".repeat(80)}))};
 const bounded=webCatalogOverview(huge);
 assert(bounded.length<=1800);assert.match(bounded,/มี 100 แบบ/);assert.match(bounded,/ดูรายการทั้งหมด/);
});
test("compact product index survives detail budget and excludes disabled products",()=>{
 const hidden={...demoCatalog.products[0],id:"hidden-product",name:"PRIVATE-HIDDEN",enabled:false};
 const data=JSON.parse(publicContext({name:"ร้านทดสอบ"},{...demoCatalog,products:[...demoCatalog.products,hidden]},"มีสินค้าอะไรบ้าง"));
 const enabled=demoCatalog.products.filter(p=>p.enabled);
 assert.equal(data.productCount,enabled.length);
 for(const p of enabled)assert(data.productIndex.some((row:{name:string})=>row.name===p.name));
 assert(!JSON.stringify(data).includes("PRIVATE-HIDDEN"));
 assert(Buffer.byteLength(JSON.stringify(data),"utf8")<=6800);
});
