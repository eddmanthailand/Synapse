import test from "node:test";import assert from "node:assert/strict";
import {propose,adjustedSellingPrice,type Snapshot} from "../src/lib/owner-assistant-actions";
import {demoCatalog,estimateCatalog,productPairs,validateCatalog,type Catalog} from "../src/lib/business-catalog";
const source=():Snapshot=>({profile:{data:{name:"ร้าน",holiday_calendar:'{"2026":["2026-12-31"]}',privacy:"เดิม"},updated_at:"v1"},catalog:{data:structuredClone(demoCatalog),updated_at:"v2"}});
test("profile allowlist and version",()=>{const s=source(),r=propose(s,{kind:"profile",patch:{name:"ใหม่"}});assert.equal(r.proposal.version,"v1");assert.deepEqual(r.next,{...s.profile.data,name:"ใหม่"});assert.throws(()=>propose(s,{kind:"profile",patch:{owner_id:"other"}}))});
test("holiday preserves other years and rejects invalid date",()=>{const s=source(),r=propose(s,{kind:"holiday",closed:true,dates:["2027-01-01"]});assert.deepEqual(JSON.parse((r.next as Record<string,string>).holiday_calendar),{"2026":["2026-12-31"],"2027":["2027-01-01"]});assert.throws(()=>propose(s,{kind:"holiday",closed:true,dates:["2027-02-30"]}));});
test("catalog preserves unrelated products and rejects imputed relationships",()=>{const s=source(),id=s.catalog.data.products[0].id,r=propose(s,{kind:"product",id,patch:{name:"ใหม่"}});assert.deepEqual((r.next as Catalog).products[1],s.catalog.data.products[1]);assert.throws(()=>propose(s,{kind:"product",id,patch:{images:[]}}));assert.throws(()=>propose(s,{kind:"product",id,patch:{materialIds:["no"]}}));});
test("time checks and creates disabled product",()=>{const s=source();assert.throws(()=>propose(s,{kind:"hours",day:0,hours:{mode:"open",ranges:[{start:"09:00",end:"09:00"}]}}));const r=propose(s,{kind:"product",id:"new",patch:{name:"ใหม่"}});assert.equal((r.next as Catalog).products.at(-1)?.enabled,false);});

test("pin shares validation and requires actual coordinates, keeps other profile data",()=>{const s=source(),r=propose(s,{kind:"pin",latitude:"13.7563",longitude:"100.5018"});assert.deepEqual(r.next,{...s.profile.data,location_latitude:"13.7563",location_longitude:"100.5018",location_place_id:""});assert.equal(r.proposal.version,"v1");assert.throws(()=>propose(s,{kind:"pin",latitude:"91",longitude:"100"}));assert.throws(()=>propose(s,{kind:"pin",latitude:"13",longitude:""}));});

test("place ID is durable; provider coordinates are never stored with it",()=>{const s=source(),r=propose(s,{kind:"pin",placeId:"ChIJexample"});assert.deepEqual(r.next,{...s.profile.data,location_place_id:"ChIJexample",location_latitude:"",location_longitude:""});assert.throws(()=>propose(s,{kind:"pin",placeId:"ChIJexample",latitude:"13",longitude:"100"}));});

test("new duplicate code and unsupported primary material colors cannot be proposed",()=>{const s=source();const m=s.catalog.data.materials.find(m=>m.code==="FAB-002")!;const code=s.catalog.data.products[0].code;assert.throws(()=>propose(s,{kind:"product",id:"new",patch:{name:"ใหม่",code:code.toLowerCase()}}),/รหัสสินค้าซ้ำ/);assert.throws(()=>propose(s,{kind:"product",id:"new",patch:{name:"ใหม่",code:"QA-UNSUPPORTED",materialIds:[m.id],materialRoles:{[m.id]:"primary"},colors:["แดงเรืองแสง"]}}),/สีที่ไม่พบ/);const valid=propose(s,{kind:"product",id:"new",patch:{name:"ใหม่",code:"QA-VALID",materialIds:[m.id],materialRoles:{[m.id]:"primary"},colors:[m.colors[0]]}});assert(valid.proposal);});

test("business hours proposals show Thai before and after instead of JSON",()=>{const r=propose(source(),{kind:"hours",day:0,hours:{mode:"open",ranges:[{start:"09:00",end:"12:00"},{start:"13:00",end:"18:00"}]}});assert.equal(r.proposal.changes[0].before,"ยังไม่ระบุ");assert.equal(r.proposal.changes[0].after,"09:00–12:00 · 13:00–18:00");});

test("atomic material family plus first spec, no inferred price, duplicate prevention",()=>{
 const s=source(),action={kind:"material",id:"new",family:{name:"QA Cotton",category:"fabric"},patch:{name:"8 oz",code:"QA-MAT-01",spec:"8 oz",colors:["Natural"]}};
 const r=propose(s,action),next=r.next as Catalog,f=next.materialFamilies!.at(-1)!,m=next.materials.at(-1)!;
 assert.equal(f.name,"QA Cotton");assert.equal(m.familyId,f.id);assert.equal(m.referencePrice,"");assert.equal(m.unit,"");assert.equal(m.enabled,false);assert.deepEqual(next.products,s.catalog.data.products);assert.equal(m.code,"QA-MAT-01");
 const nextSnapshot={...s,catalog:{...s.catalog,data:next}};
 assert.throws(()=>propose(nextSnapshot,action),/รหัสรายการซ้ำ/);
 const another=propose(nextSnapshot,{...action,patch:{...action.patch,name:"10 oz",code:"QA-MAT-02"}}).next as Catalog;
 assert.equal(another.materialFamilies!.length,next.materialFamilies!.length);assert.equal(another.materials.at(-1)!.familyId,f.id);
 assert.throws(()=>propose(s,{...action,patch:{...action.patch,familyId:"unknown"}}));
 assert.throws(()=>propose(s,{...action,id:s.catalog.data.materials[0].id}));
});

test("bulk price rounds in satang and preserves blank/zero",()=>{
 assert.equal(adjustedSellingPrice("10.01","50"),"15.02");assert.equal(adjustedSellingPrice("10.05","-10"),"9.05");
 assert.equal(adjustedSellingPrice("","5"),"");assert.equal(adjustedSellingPrice("0.00","10"),"0.00");
 assert.throws(()=>adjustedSellingPrice("99999999.99","100"));assert.throws(()=>adjustedSellingPrice("1","-100.01"));assert.throws(()=>adjustedSellingPrice("1","1e2"));
});
test("bulk proposal changes only selling fields and uses catalog CAS version",()=>{
 const s=source(),prior=structuredClone(s.catalog.data),p=prior.products[0];
 const action={kind:"bulk_selling_price",patch:{percent:"10",products:[p.id],materialFamilies:["family-raw"],decorations:["screen"]}};
 const r=propose(s,action),next=r.next as Catalog;
 assert.equal(r.proposal.area,"catalog");assert.equal(r.proposal.version,"v2");assert.deepEqual(s.catalog.data,prior);
 assert.equal(next.products[0].offers[0].price,"55");
 assert.equal(next.products[0].offers[1].tiers[0].price,"71.5");
 assert.equal(next.products[0].offers[1].tiers[0].min,p.offers[1].tiers[0].min);
 assert.equal(next.products[0].offers[1].tiers[1].max,"");assert.equal(next.products[0].offers[1].price,"");
 assert.equal(next.products[0].offers[0].moq,p.offers[0].moq);assert.deepEqual(next.products.slice(1),prior.products.slice(1));
 assert.equal(next.materials[0].referencePrice,"52.8");assert.equal(next.materials[1].referencePrice,prior.materials[1].referencePrice);
 assert.equal(next.decorations![0].rules[0].price,"33");assert.deepEqual(next.decorations!.slice(1),prior.decorations!.slice(1));
 assert(r.proposal.changes.every(c=>c.before!==c.after));assert(r.proposal.changes.some(c=>c.before==="65"&&c.after==="71.5"));
});
test("bulk scope rejects unknown and inappropriate fields",()=>{
 const s=source();
 for(const patch of [{percent:"5"},{percent:"5",products:["missing"]},{percent:"5",products:["flat-tote","flat-tote"]},{percent:"5",materialFamilies:"all"},{percent:"5",products:"all",internalCost:"all"},{percent:"0",products:"all"},{percent:"5",materials:["pvc-210"]}])assert.throws(()=>propose(s,{kind:"bulk_selling_price",patch}));
 const r=propose(s,{kind:"bulk_selling_price",patch:{percent:"-5",products:"all",materials:"all",decorations:"all"}});
 assert.equal((r.next as Catalog).materials.find(m=>m.id==="pvc-210")?.referencePrice,"");
});

test("base selling price plus primary surcharges resolves exactly and preserves legacy offers",()=>{
 const s=source(),original=s.catalog.data.products[0],patch={basePricing:{enabled:true,bases:[{sizeId:"s",price:"300",moq:"50",tiers:[]}],surcharges:{"cotton-8":"0","canvas-8":"20","canvas-10":"50","canvas-12":""}}};
 const result=propose(s,{kind:"product",id:original.id,patch}),next=result.next as Catalog,p=next.products[0];
 assert.equal(validateCatalog(next),null);assert.equal(result.proposal.version,"v2");assert.deepEqual(p.offers,original.offers);
 for(const [id,expected] of [["cotton-8",300],["canvas-8",320],["canvas-10",350]] as const)assert.deepEqual(estimateCatalog(next,p.id,"s",id,50),{state:"priced",unitPrice:expected,total:expected*50});
 assert.deepEqual(estimateCatalog(next,p.id,"s","canvas-12",50),{state:"handoff"});
 assert.deepEqual(estimateCatalog(next,p.id,"s","cotton-8",49),{state:"minimum"});
 assert.deepEqual(estimateCatalog(next,p.id,"m","cotton-8",100),{state:"handoff"});
 const snapshot={...s,catalog:{...s.catalog,data:next}};
 assert.throws(()=>propose(snapshot,{kind:"bulk_selling_price",patch:{percent:"10",products:"all"}}));
 assert.throws(()=>propose(snapshot,{kind:"product",id:p.id,patch:{offers:[]}}));
 const updated=propose(snapshot,{kind:"product",id:p.id,patch:{basePricing:{surcharges:{"canvas-8":"25"}}}}).next as Catalog;
 assert.equal(updated.products[0].basePricing?.surcharges["cotton-8"],"0");
 assert.deepEqual(updated.products[0].basePricing?.bases,p.basePricing?.bases);
 const restored=propose(snapshot,{kind:"product",id:p.id,patch:{basePricing:{enabled:false}}}).next as Catalog;
 assert.deepEqual(productPairs(restored.products[0]),productPairs(original));
 assert.deepEqual(restored.products[0].basePricing?.bases,p.basePricing?.bases);
});
test("base tiers preserve ranges, exact cents and reject invalid surcharge relationships",()=>{
 const s=source(),p=s.catalog.data.products[0],basePricing={enabled:true,bases:[{sizeId:"s",price:"",moq:"",tiers:[{min:"50",max:"99",price:"30.01"},{min:"100",max:"",price:"20.02"}]}],surcharges:{"cotton-8":"0.02"}};
 const next=propose(s,{kind:"product",id:p.id,patch:{basePricing}}).next as Catalog;
 assert.deepEqual(estimateCatalog(next,p.id,"s","cotton-8",50),{state:"priced",unitPrice:30.03,total:1501.5});
 assert.deepEqual(estimateCatalog(next,p.id,"s","cotton-8",100),{state:"priced",unitPrice:20.04,total:2004});
 assert.throws(()=>propose(s,{kind:"product",id:p.id,patch:{basePricing:{...basePricing,surcharges:{webbing:"10"}}}}));
 assert.throws(()=>propose(s,{kind:"product",id:p.id,patch:{basePricing:{...basePricing,surcharges:{"cotton-8":"-1"}}}}));
});

import {directBaseSurchargeCommand,resolveBaseSurcharge} from "../src/lib/owner-base-price-command";
test("exact surcharge command resolves one material and product without editing offers",()=>{
 const s=source(),p=s.catalog.data.products[0],m=s.catalog.data.materials.find(m=>m.id==="canvas-8")!;
 const c=propose(s,{kind:"product",id:p.id,patch:{basePricing:{enabled:true,bases:[{sizeId:"s",price:"300",moq:"50",tiers:[]}],surcharges:{[m.id]:"20","cotton-8":"0"}}}}).next as Catalog;
 const saved={...s,catalog:{...s.catalog,data:c}},cmd=directBaseSurchargeCommand("ช่วยเปลี่ยนส่วนเพิ่มราคาขายของวัตถุดิบ "+m.code+" ในสินค้า "+p.code+" จาก 20 เป็น 25 บาทต่อชิ้น ขอเสนอก่อนยืนยัน")!;
 assert(cmd);
 const r=resolveBaseSurcharge(c,cmd),next=propose(saved,r.action).next as Catalog;
 assert.deepEqual(next.products[0].offers,c.products[0].offers);
 assert.deepEqual(next.products[0].basePricing?.bases,c.products[0].basePricing?.bases);
 assert.equal(next.products[0].basePricing?.surcharges[m.id],"25");
 assert.equal(next.products[0].basePricing?.surcharges["cotton-8"],"0");
 assert.deepEqual(next.products.slice(1),c.products.slice(1));assert.deepEqual(next.materials,c.materials);
 assert.throws(()=>resolveBaseSurcharge(c,{...cmd,expected:"21"}));
 assert.throws(()=>resolveBaseSurcharge(s.catalog.data,cmd));
 assert.throws(()=>resolveBaseSurcharge(c,{...cmd,productCode:"UNKNOWN"}));
 assert.equal(resolveBaseSurcharge(c,{...cmd,value:"20"}).action,null);
});
test("complex or ambiguous surcharge commands must use planner",()=>{
 for(const q of ["เปลี่ยนส่วนเพิ่มวัตถุดิบ CAN-010 เป็น 25 บาท","เปลี่ยนส่วนเพิ่มวัตถุดิบ CAN-010 ในสินค้า BAG-001 เป็น -25 บาท","เปลี่ยนส่วนเพิ่มวัตถุดิบ CAN-010 ในสินค้า BAG-001 เป็น 25 บาท และปรับ MOQ ด้วย","เปลี่ยนต้นทุนวัตถุดิบ CAN-010 ในสินค้า BAG-001 เป็น 25 บาท","ไม่ต้องเปลี่ยนส่วนเพิ่มวัตถุดิบ CAN-010 ในสินค้า BAG-001 เป็น 25 บาท"])assert.equal(directBaseSurchargeCommand(q),null);
});

test("bulk active base modes ask choice, preserve legacy and disclose final component rounding",()=>{
 const s=source(),p=s.catalog.data.products[0];p.basePricing={enabled:true,bases:[{sizeId:"s",price:"0.05",moq:"50",tiers:[]},{sizeId:"m",price:"",moq:"",tiers:[{min:"50",max:"99",price:"300"},{min:"100",max:"",price:"250"}]}],surcharges:{"cotton-8":"0.05","canvas-8":"20","canvas-10":""}};
 const before=structuredClone(s.catalog.data),action={kind:"bulk_selling_price",patch:{percent:"10",products:[p.id]}};
 assert.throws(()=>propose(s,action),/กรุณาเลือก/);
 assert.throws(()=>propose(s,{...action,patch:{...action.patch,baseMode:"oops"}}));
 const base=propose(s,{...action,patch:{...action.patch,baseMode:"base_only"}}),bp=(base.next as Catalog).products[0];
 assert.equal(bp.basePricing?.bases[1].tiers[0].price,"330");assert.equal(bp.basePricing?.surcharges["canvas-8"],"20");
 assert.equal(productPairs(bp).find(o=>o.sizeId==="m"&&o.materialId==="canvas-8")?.tiers[0].price,"350");
 const both=propose(s,{...action,patch:{...action.patch,baseMode:"base_and_surcharge"}}),ap=(both.next as Catalog).products[0];
 assert.equal(ap.basePricing?.surcharges["canvas-8"],"22");assert.equal(ap.basePricing?.surcharges["canvas-10"],"");
 assert.equal(productPairs(ap).find(o=>o.sizeId==="s"&&o.materialId==="cotton-8")?.price,"0.12");
 assert(both.proposal.changes.some(c=>c.before==="0.1"&&c.after==="0.12"&&c.label.includes("0.11")));
 assert.equal(ap.basePricing?.bases[1].tiers[0].min,"50");assert.equal(ap.basePricing?.bases[1].tiers[1].max,"");
 assert.deepEqual(ap.offers,before.products[0].offers);assert.deepEqual((both.next as Catalog).materials,before.materials);assert.deepEqual(s.catalog.data,before);
 const missing=productPairs(ap).find(o=>o.sizeId==="m"&&o.materialId==="canvas-10")!;
 assert.equal(missing.price,"");assert.equal(missing.moq,"50");assert.deepEqual(estimateCatalog(both.next as Catalog,p.id,"m","canvas-10",50),{state:"handoff"});
});
