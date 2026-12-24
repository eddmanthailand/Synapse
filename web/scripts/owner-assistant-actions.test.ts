import test from "node:test";import assert from "node:assert/strict";
import {propose,type Snapshot} from "../src/lib/owner-assistant-actions";
import {demoCatalog,type Catalog} from "../src/lib/business-catalog";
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
