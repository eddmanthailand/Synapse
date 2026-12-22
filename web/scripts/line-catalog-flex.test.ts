import assert from "node:assert/strict";
import test from "node:test";
import {buildCatalogFlex,wantsCatalog} from "../src/lib/line/catalog-flex";
import {projectCustomerCatalog} from "../src/lib/customer-catalog";
import {demoCatalog} from "../src/lib/business-catalog";
import {allowedPublicImage} from "../src/lib/catalog/public-test";
import {jpegDimensions} from "../src/lib/catalog/jpeg";
test("catalog/image request recognized; price handling stays separate",()=>{
 assert(wantsCatalog("มีรูปไหมครับ"));assert(wantsCatalog("มีกระเป๋าแบบไหนบ้างครับ"));assert(!wantsCatalog("สวัสดีครับ"));
});
test("cards use live product projection and safe fixed HTTPS URLs only",()=>{
 const id="11111111-1111-4111-8111-111111111111";
 const catalog=projectCustomerCatalog({...demoCatalog,products:demoCatalog.products.map((p,i)=>i===0?{...p,images:[{id,originalMime:"image/webp",width:300,height:300}]}:p)},{name:"ร้านทดสอบ"});
 assert(allowedPublicImage(catalog,id));assert(!allowedPublicImage(catalog,"not-allowed"));
 const card=buildCatalogFlex(catalog,new Set([id]));
 assert(card);const json=JSON.stringify(card);assert.match(json,/format=jpeg/);assert.match(json,/https:\/\/synapse.cmidcoteam.workers.dev\/catalog\/test\/make-to-order/);assert.doesNotMatch(json,/referencePrice|originalMime|service_role/);
 assert(!JSON.stringify(buildCatalogFlex(catalog,new Set())).includes("format=jpeg"));
 assert.equal(jpegDimensions(new Uint8Array([255,216,255,0])),null);
});

import {testCatalogPathFor,publicCatalogImageUrl} from "../src/lib/catalog/public-url";
test("stable test routes follow the form, not the editable shop name",()=>{assert.equal(testCatalogPathFor("make-to-order"),"/catalog/test/make-to-order");assert.equal(testCatalogPathFor("services"),"/catalog/test/services");assert.match(publicCatalogImageUrl("id","jpeg"),/\/api\/catalog\/test\/make-to-order\/image/);});
