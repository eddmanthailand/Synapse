import {type CatalogPresentation,validateCatalogPresentation} from "@/lib/catalog-presentation";
import {type Decoration,validateDecoration,demoDecorations} from "@/lib/catalog-decoration";
import { type CatalogImage,type ColorHex,validCatalogImages,validColorHexes,hexForColor } from "@/lib/catalog-media";
export type Size = { id:string; label:string; dimensions:string };
export type MaterialFamily = {id:string;name:string;category:string};
export type Material = { familyId?:string; id:string; name:string; code:string; category:string; colors:string[]; colorHex?:ColorHex; images?:CatalogImage[]; spec:string; unit:string; referencePrice:string; enabled:boolean };
export type Tier = { min:string; max:string; price:string };
export type Offer = { sizeId:string|null; materialId:string|null; price:string; moq:string; tiers:Tier[] };
export const materialRoles=["primary","secondary","accessory"] as const;
export type MaterialRole=typeof materialRoles[number];
export const materialRoleLabels:Record<MaterialRole,string>={primary:"วัตถุดิบหลัก",secondary:"วัตถุดิบประกอบ",accessory:"Accessories"};
export const shippingPolicies = ["included","seller-extra","customer-arranged"] as const;
export type ShippingPolicy = typeof shippingPolicies[number];
export const shippingPolicyLabels:Record<ShippingPolicy,string> = {included:"ราคานี้รวมค่าขนส่ง", "seller-extra":"ร้านจัดส่งและคิดค่าขนส่งแยก", "customer-arranged":"ลูกค้าจัดการขนส่งเอง"};
export type BasePricing = {enabled:boolean;bases:Omit<Offer,"materialId">[];surcharges:Record<string,string>};
export type Product = { basePricing?:BasePricing; decorationIds?:string[]; shippingPolicy?:ShippingPolicy; id:string; name:string; code:string; description:string; colors:string[]; colorHex?:ColorHex; images?:CatalogImage[]; enabled:boolean; sizes:Size[]; materialIds:string[]; materialRoles:Record<string,MaterialRole|"">; offers:Offer[] };
export type SalesPolicy = { paymentTerms:string };
export type Catalog = { products:Product[]; materials:Material[]; decorations?:Decoration[]; presentation?:CatalogPresentation; materialFamilies?:MaterialFamily[]; salesPolicy?:SalesPolicy };
export const emptyCatalog = ():Catalog => ({products:[],materials:[],materialFamilies:[]});
export function materialDisplayName(c:Catalog,m:Material):string {
 const family=(c.materialFamilies??[]).find(f=>f.id===m.familyId);
 return family?(m.name==="มาตรฐาน"?family.name:family.name+" · "+m.name):m.name;
}
export function groupedMaterials(c:Catalog,materials:Material[]=c.materials){
 const result=new Map<string,{family:MaterialFamily;variants:Material[];legacy:boolean}>();
 for(const m of materials){
  const actual=(c.materialFamilies??[]).find(f=>f.id===m.familyId);
  const family=actual??{id:m.id,name:m.name,category:m.category};
  const key=actual?"family:"+family.id:"legacy:"+family.id;
  const group=result.get(key)??{family,variants:[],legacy:!actual};group.variants.push(m);result.set(key,group);
 }
 return [...result.values()].map(group=>({...group,variants:[...group.variants].sort((a,b)=>a.name.localeCompare(b.name,"th",{numeric:true}))}));
}
export const emptyMaterial = ():Material => ({id:crypto.randomUUID(),name:"",code:"",category:"",colors:[],spec:"",unit:"",referencePrice:"",enabled:true});
export const emptyProduct = ():Product => ({id:crypto.randomUUID(),name:"",code:"",description:"",colors:[],enabled:true,sizes:[],materialIds:[],materialRoles:{},offers:[]});
export const emptyOffer=(sizeId:string|null,materialId:string|null):Offer=>({sizeId,materialId,price:"",moq:"",tiers:[]});
export const pairKey=(o:Pick<Offer,"sizeId"|"materialId">)=>JSON.stringify([o.sizeId,o.materialId]);
export function addSellingPrice(base:string,surcharge:string):string{
 if(!base||!surcharge||!money(base)||!money(surcharge))return "";
 const cents=(value:string)=>{const [whole,frac=""]=value.split(".");return Number(whole)*100+Number(frac.padEnd(2,"0"));};
 const total=cents(base)+cents(surcharge);if(total>9999999999)return "";
 const fraction=String(total%100).padStart(2,"0").replace(/0+$/,"");
 return String(Math.floor(total/100))+(fraction?"."+fraction:"");
}
export function productPairs(p:Product):Offer[] {
  const sizes=p.sizes.length?p.sizes.map(s=>s.id):[null];
  const main=p.materialIds.filter(id=>p.materialRoles[id]==="primary");
  const materials=main.length?main:[null];
  return sizes.flatMap(sizeId=>materials.map(materialId=>{
   if(p.basePricing?.enabled===true){
    const base=p.basePricing.bases.find(o=>o.sizeId===sizeId),surcharge=materialId===null?"0":p.basePricing.surcharges[materialId];
    if(!base)return emptyOffer(sizeId,materialId);
    if(surcharge===undefined||surcharge==="")return {...emptyOffer(sizeId,materialId),moq:String(effectiveMoq({...base,materialId:null})??"")};
    if(base.tiers.length){const tiers=base.tiers.map(t=>({...t,price:addSellingPrice(t.price,surcharge)}));return tiers.some(t=>!t.price)?emptyOffer(sizeId,materialId):{sizeId,materialId,price:"",moq:"",tiers};}
    return {sizeId,materialId,price:addSellingPrice(base.price,surcharge),moq:base.moq,tiers:[]};
   }
   return p.offers.find(o=>o.sizeId===sizeId&&o.materialId===materialId)??emptyOffer(sizeId,materialId);
  }));
}
export function sizeLabel(size:Size) { return [size.label.trim(),size.dimensions.trim()].filter(Boolean).join(" · "); }
export function hasPrice(offer:Offer){return offer.price!==""||offer.tiers.length>0;}

const isText=(v:unknown,max=4000):v is string=>typeof v==="string"&&v.length<=max;
const id=(v:unknown):v is string=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(v);
const unique=(a:string[])=>new Set(a).size===a.length;
const validColors=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=40&&v.every(c=>isText(c,100)&&!!c.trim())&&unique(v);
const money=(v:unknown):v is string=>typeof v==="string"&&(v===""||/^\d{1,8}(?:\.\d{1,2})?$/.test(v));
const quantity=(v:unknown):v is string=>typeof v==="string"&&(v===""||/^[1-9]\d{0,8}$/.test(v));
const isRecord=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
/** Tier prices define the effective minimum. Manual MOQ applies only without tiers. */
export function effectiveMoq(o:Offer):number|null{
 if(o.tiers.length){const starts=o.tiers.map(t=>t.min).filter(min=>quantity(min)&&min!=="").map(Number);return starts.length===o.tiers.length?Math.min(...starts):null;}
 return quantity(o.moq)&&o.moq!==""?Number(o.moq):null;
}
export function validateOffer(o:Offer):string|null {
  if(!money(o.price)||!quantity(o.moq)||!Array.isArray(o.tiers)||o.tiers.length>20)return "ราคาและ MOQ ต้องเป็นตัวเลขที่ถูกต้อง";
  if(o.tiers.some(t=>!isRecord(t)))return "รูปแบบขั้นราคาไม่ถูกต้อง";
  let previousMax=0;
  const sorted=[...o.tiers].sort((a,b)=>Number(a.min)-Number(b.min));
  for(let i=0;i<sorted.length;i++){
    const t=sorted[i];
    if(!isRecord(t)||!quantity(t.min)||t.min===""||!quantity(t.max)||!money(t.price)||t.price==="")return "กรอกจำนวนเริ่มต้นและราคาต่อชิ้นของทุกขั้นให้ครบ";
    const min=Number(t.min), max=t.max===""?Infinity:Number(t.max);
    if(min>max||min<=previousMax||(max===Infinity&&i!==sorted.length-1))return "ขั้นราคาซ้อนกันหรือช่วงจำนวนไม่ถูกต้อง";
    previousMax=max;
  }
  return null;
}
export function validateBasePricing(p:Product):string|null{
 const b=p.basePricing;if(b===undefined)return null;
 if(!isRecord(b)||typeof b.enabled!=="boolean"||!Array.isArray(b.bases)||b.bases.length>30||!isRecord(b.surcharges))return "รูปแบบราคาฐานไม่ถูกต้อง";
 const sizes:(string|null)[]=p.sizes.length?p.sizes.map(s=>s.id):[null], materials=p.materialIds.filter(id=>p.materialRoles[id]==="primary");
 if(b.bases.some(o=>!isRecord(o)||Object.keys(o).some(k=>!["sizeId","price","moq","tiers"].includes(k))||!sizes.includes(o.sizeId)||validateOffer({...o,materialId:null}))||new Set(b.bases.map(o=>o.sizeId)).size!==b.bases.length)return "ตรวจราคาฐานของแต่ละไซซ์";
 if(Object.entries(b.surcharges).some(([id,value])=>!materials.includes(id)||!money(value)))return "ตรวจราคาบวกเพิ่มของวัตถุดิบหลัก";
 for(const o of b.bases)for(const extra of (materials.length?materials.map(id=>b.surcharges[id]??""):["0"])){
  if(extra!==""&&[o.price,...o.tiers.map(t=>t.price)].some(price=>price!==""&&!addSellingPrice(price,extra)))return "ราคาฐานรวมส่วนเพิ่มเกินขอบเขต";
 }
 return null;
}
export function validateCatalog(raw:unknown):string|null {
  if(!isRecord(raw)||!Array.isArray(raw.products)||!Array.isArray(raw.materials)||raw.products.length>100||raw.materials.length>300)return "จำนวนรายการหรือรูปแบบข้อมูลไม่ถูกต้อง";
  const c=raw as Catalog;
  if(c.presentation!==undefined&&!validateCatalogPresentation(c.presentation))return "กรุณาตรวจข้อความแค็ตตาล็อก";
  if(c.salesPolicy!==undefined&&(!isRecord(c.salesPolicy)||!isText(c.salesPolicy.paymentTerms)))return "กรุณาตรวจเงื่อนไขการชำระเงิน";
  if(c.materials.some(m=>!isRecord(m)||!id(m.id)||!isText(m.name,200)||!m.name.trim()||!validColors(m.colors)||!validColorHexes(m.colorHex,m.colors)||(m.images!==undefined&&!validCatalogImages(m.images))||![m.code,m.category,m.spec,m.unit].every(x=>isText(x,400))||!money(m.referencePrice)||typeof m.enabled!=="boolean")||!unique(c.materials.map(m=>m.id)))return "กรุณาตรวจข้อมูลวัตถุดิบ";
  if(c.materialFamilies!==undefined&&(!Array.isArray(c.materialFamilies)||c.materialFamilies.length>300||c.materialFamilies.some(f=>!isRecord(f)||!id(f.id)||!isText(f.name,200)||!f.name.trim()||!isText(f.category,400))||!unique(c.materialFamilies.map(f=>f.id))))return "กรุณาตรวจกลุ่มวัตถุดิบ";
  if(c.materials.some(m=>m.familyId!==undefined&&!(c.materialFamilies??[]).some(f=>f.id===m.familyId)))return "ไม่พบวัตถุดิบหลักของสเปก";
  if(c.decorations!==undefined&&(!Array.isArray(c.decorations)||c.decorations.length>100||c.decorations.some(d=>validateDecoration(d)!==null)||!unique(c.decorations.map(d=>d.id))))return "กรุณาตรวจคลังงานตกแต่ง";
  const decorationIds=new Set((c.decorations??[]).map(d=>d.id));
  const materialIds=new Set(c.materials.map(m=>m.id));
  for(const p of c.products){
    if(!isRecord(p)||!id(p.id)||!isText(p.name,200)||!p.name.trim()||!isText(p.code,200)||!isText(p.description)||(p.shippingPolicy!==undefined&&!shippingPolicies.includes(p.shippingPolicy))||!validColors(p.colors)||!validColorHexes(p.colorHex,p.colors)||(p.images!==undefined&&!validCatalogImages(p.images))||typeof p.enabled!=="boolean"||!Array.isArray(p.sizes)||p.sizes.length>30||!Array.isArray(p.materialIds)||p.materialIds.length>30||!Array.isArray(p.offers)||p.offers.length>900)return "กรุณาตรวจข้อมูลสินค้า";
    if(p.decorationIds!==undefined&&(!Array.isArray(p.decorationIds)||p.decorationIds.length>30||!unique(p.decorationIds)||p.decorationIds.some(d=>!decorationIds.has(d))))return "รายการงานตกแต่งที่ผูกกับสินค้าไม่ถูกต้อง";
    if(p.sizes.some(s=>!isRecord(s)||!id(s.id)||!isText(s.label,200)||!isText(s.dimensions,200)||!(s.label.trim()||s.dimensions.trim()))||!unique(p.sizes.map(s=>s.id)))return "แต่ละไซซ์ต้องมีชื่อหรือขนาดอย่างน้อยหนึ่งอย่าง";
    if(!unique(p.materialIds)||p.materialIds.some(x=>!materialIds.has(x))||!isRecord(p.materialRoles)||Object.keys(p.materialRoles).length!==p.materialIds.length||p.materialIds.some(x=>!materialRoles.includes(p.materialRoles[x] as MaterialRole)))return "กรุณาระบุประเภทวัตถุดิบทุกตัวที่ผูกกับสินค้า";
    const pairs=new Set(productPairs({...p,basePricing:undefined,offers:[]}).map(pairKey));
    if(p.offers.some(o=>!isRecord(o)||!pairs.has(pairKey(o)))||!unique(p.offers.map(pairKey)))return "คู่ไซซ์และวัตถุดิบไม่ถูกต้อง";
    for(const o of p.offers){const error=validateOffer(o);if(error)return error;}
    const baseError=validateBasePricing(p);if(baseError)return baseError;
  }
  return unique(c.products.map(p=>p.id))?null:"รหัสสินค้าซ้ำ";
}
/** An unset policy is unknown; never imply free shipping. Seller-extra requires a separate quote. */
export function quoteShipping(p:Product):{policy:ShippingPolicy|null; label:string; requiresShippingEstimate:boolean}{
  const policy=p.shippingPolicy??null;
  return {policy,label:policy?shippingPolicyLabels[policy]:"ยังไม่ได้กำหนดเงื่อนไขขนส่ง",requiresShippingEstimate:policy===null||policy==="seller-extra"};
}
export type QuoteResult = { state:"priced"; unitPrice:number; total:number } | { state:"unavailable"|"minimum"|"handoff" };
/** No inference across sizes, materials, pricing gaps or disabled records. */
export function estimateCatalog(c:Catalog,productId:string,sizeId:string|null,materialId:string|null,qty:number):QuoteResult {
  const p=c.products.find(item=>item.id===productId);
  if(!p?.enabled||(materialId!==null&&!c.materials.some(m=>m.id===materialId&&m.enabled)))return {state:"unavailable"};
  if(!Number.isSafeInteger(qty)||qty<=0)return {state:"handoff"};
  const o=productPairs(p).find(row=>row.sizeId===sizeId&&row.materialId===materialId);
  if(!o||validateOffer(o))return {state:"handoff"};
  const minimum=effectiveMoq(o);if(minimum!==null&&qty<minimum)return {state:"minimum"};
  const tier=o.tiers.find(t=>qty>=Number(t.min)&&(t.max===""||qty<=Number(t.max)));
  const unit=tier?.price??(o.tiers.length?"":o.price);
  if(unit==="")return {state:"handoff"};
  const cents=Math.round(Number(unit)*100);return {state:"priced",unitPrice:cents/100,total:cents*qty/100};
}
export function availableCatalogMaterials(c:Catalog,p:Product):Material[]{return p.enabled?c.materials.filter(m=>m.enabled&&p.materialIds.includes(m.id)):[];}
export function availablePrimaryMaterials(c:Catalog,p:Product):Material[]{return availableCatalogMaterials(c,p).filter(m=>p.materialRoles[m.id]==="primary");}
export function availableProductColors(p:Product,m:Material):string[]{if(!p.enabled||!m.enabled||!p.materialIds.includes(m.id)||p.materialRoles[m.id]!=="primary")return [];return p.colors.length?m.colors.filter(name=>p.colors.some(candidate=>candidate===name||(hexForColor(candidate,p.colorHex)&&hexForColor(candidate,p.colorHex)?.toUpperCase()===hexForColor(name,m.colorHex)?.toUpperCase()))):[...m.colors];}
export const demoCatalog:Catalog={
 decorations:demoDecorations,
 materialFamilies:[
 {id:"family-raw",name:"ผ้าดิบไม่ฟอก",category:"ผ้า"},
 {id:"family-canvas",name:"แคนวาส",category:"ผ้า"},
 {id:"family-pvc",name:"ผ้า Oxford เคลือบ PVC",category:"ผ้า"},
 {id:"family-spunbond",name:"สปันบอนด์ PP",category:"ผ้าไม่ทอ"},
 {id:"family-lining",name:"ผ้าซับในคอตตอน",category:"ผ้าซับใน"},
 {id:"family-webbing",name:"สายหูจับผ้าทอ",category:"อุปกรณ์"},
 {id:"family-zipper",name:"ซิปไนลอน",category:"อุปกรณ์"}
 ],
 salesPolicy:{paymentTerms:"มัดจำ 50% เมื่อยืนยันคำสั่งผลิต และชำระส่วนที่เหลือก่อนจัดส่ง"},
 materials:[
  {id:"cotton-8",familyId:"family-raw",name:"8 oz",code:"FAB-001",category:"ผ้าดิบไม่ฟอก",colors:["ธรรมชาติ"],spec:"คอตตอน 100% น้ำหนัก 8 oz หน้าผ้า 58 นิ้ว",unit:"หลา",referencePrice:"48",enabled:true},
  {id:"canvas-12",familyId:"family-canvas",name:"12 oz",code:"FAB-002",category:"แคนวาส",colors:["ครีม","ดำ","กรมท่า"],spec:"คอตตอนแคนวาส 12 oz หน้าผ้า 58 นิ้ว",unit:"หลา",referencePrice:"85",enabled:true},
  {id:"cotton-5",familyId:"family-raw",name:"5 oz",code:"RAW-005",category:"ผ้าดิบไม่ฟอก",colors:["ธรรมชาติ"],spec:"คอตตอน 100% ไม่ฟอก 5 oz/ตร.หลา หน้าผ้า 58 นิ้ว",unit:"หลา",referencePrice:"38",enabled:true},
  {id:"canvas-8",familyId:"family-canvas",name:"8 oz",code:"CAN-008",category:"แคนวาส",colors:["ครีม","ดำ","กรมท่า"],spec:"คอตตอน 100% ทอแคนวาส 8 oz/ตร.หลา หน้าผ้า 58 นิ้ว",unit:"หลา",referencePrice:"55",enabled:true},
  {id:"canvas-10",familyId:"family-canvas",name:"10 oz",code:"CAN-010",category:"แคนวาส",colors:["ครีม","ดำ","กรมท่า","เขียวเข้ม"],colorHex:{"เขียวเข้ม":"#164737"},spec:"คอตตอน 100% ทอแคนวาส 10 oz/ตร.หลา หน้าผ้า 58 นิ้ว",unit:"หลา",referencePrice:"70",enabled:true},
  {id:"pvc-210",familyId:"family-pvc",name:"210D",code:"PVC-210",category:"ผ้าเคลือบ PVC",colors:["ดำ","กรมท่า"],spec:"โพลีเอสเตอร์ Oxford 210D เคลือบ PVC ด้านหลัง หนาอ้างอิง 0.20 มม.",unit:"เมตร",referencePrice:"",enabled:true},
  {id:"pvc-300",familyId:"family-pvc",name:"300D",code:"PVC-300",category:"ผ้าเคลือบ PVC",colors:["ดำ","เทา"],spec:"โพลีเอสเตอร์ Oxford 300D × 250D เคลือบ PVC หนาอ้างอิง 0.42 มม.",unit:"เมตร",referencePrice:"",enabled:true},
  {id:"spunbond-60",familyId:"family-spunbond",name:"60 GSM",code:"SPB-060",category:"สปันบอนด์",colors:["ขาว","ดำ","แดง"],spec:"PP ไม่ทอ น้ำหนัก 60 กรัม/ตร.ม.",unit:"เมตร",referencePrice:"",enabled:true},
  {id:"spunbond-80",familyId:"family-spunbond",name:"80 GSM",code:"SPB-080",category:"สปันบอนด์",colors:["ขาว","ดำ","กรมท่า"],spec:"PP ไม่ทอ น้ำหนัก 80 กรัม/ตร.ม.",unit:"เมตร",referencePrice:"",enabled:true},
  {id:"spunbond-100",familyId:"family-spunbond",name:"100 GSM",code:"SPB-100",category:"สปันบอนด์",colors:["ขาว","ดำ","กรมท่า"],spec:"PP ไม่ทอ น้ำหนัก 100 กรัม/ตร.ม.",unit:"เมตร",referencePrice:"",enabled:true},
  {id:"lining",familyId:"family-lining",name:"120 GSM",code:"FAB-003",category:"ผ้าซับใน",colors:["ครีม","ดำ"],spec:"ผ้าซับในทอเรียบ 120 GSM",unit:"หลา",referencePrice:"35",enabled:true},
  {id:"webbing",familyId:"family-webbing",name:"25 มม.",code:"ACC-002",category:"อุปกรณ์",colors:["ธรรมชาติ","ดำ","กรมท่า"],spec:"กว้าง 25 มม.",unit:"เมตร",referencePrice:"12",enabled:true},
  {id:"zipper",familyId:"family-zipper",name:"เบอร์ 5",code:"ACC-001",category:"อุปกรณ์",colors:["ดำ"],spec:"เบอร์ 5",unit:"เส้น",referencePrice:"9",enabled:true}
 ],
 products:[
  {id:"flat-tote",decorationIds:["screen","transfer"],name:"กระเป๋าผ้าทรงแบน (Flat Tote)",code:"BAG-001",description:"กระเป๋าผ้าตามสั่งทรงแบน ไม่มีก้นขยาย เหมาะกับเอกสารและงานอีเวนต์ เลือกผ้าหลักได้หลายชนิด",colors:["ธรรมชาติ","ครีม","ดำ","กรมท่า"],enabled:true,shippingPolicy:"seller-extra",sizes:[{id:"s",label:"S",dimensions:"25 × 30 ซม."},{id:"m",label:"M (ใส่ A4)",dimensions:"30 × 35 ซม."},{id:"l",label:"L",dimensions:"35 × 40 ซม."}],materialIds:["cotton-8","canvas-8","canvas-10","canvas-12","webbing"],materialRoles:{"cotton-8":"primary","canvas-8":"primary","canvas-10":"primary","canvas-12":"primary","webbing":"accessory"},offers:[
   {sizeId:"s",materialId:"cotton-8",price:"50",moq:"50",tiers:[]},
   {sizeId:"m",materialId:"cotton-8",price:"",moq:"",tiers:[{min:"50",max:"99",price:"65"},{min:"100",max:"",price:"55"}]},
   {sizeId:"l",materialId:"cotton-8",price:"75",moq:"50",tiers:[]},
   {sizeId:"s",materialId:"canvas-12",price:"80",moq:"50",tiers:[]},
   {sizeId:"l",materialId:"canvas-12",price:"115",moq:"50",tiers:[]}
  ]},
  {id:"canvas-tote",decorationIds:["screen","embroidery"],name:"กระเป๋าโท้ทแบ็กทรงก้นขยาย (Gusset Tote)",code:"BAG-002",description:"กระเป๋าทรงตั้งได้ มีก้นขยายและหูจับผ้าทอ เหมาะกับสินค้าพรีเมียม",colors:["ครีม","ดำ","กรมท่า"],enabled:true,shippingPolicy:"seller-extra",sizes:[{id:"standard",label:"M",dimensions:"35 × 40 × 10 ซม."},{id:"large",label:"L",dimensions:"40 × 45 × 12 ซม."}],materialIds:["canvas-12","webbing"],materialRoles:{"canvas-12":"primary","webbing":"accessory"},offers:[{sizeId:"standard",materialId:"canvas-12",price:"110",moq:"50",tiers:[]},{sizeId:"large",materialId:"canvas-12",price:"140",moq:"50",tiers:[]}]},
  {id:"zip-pouch",decorationIds:["screen"],name:"กระเป๋าซิปทรงซอง (Zip Pouch)",code:"BAG-003",description:"กระเป๋าซิปสำหรับของชิ้นเล็ก มีซับในและซิปไนลอน",colors:["ครีม","ดำ"],enabled:true,shippingPolicy:"customer-arranged",sizes:[{id:"standard",label:"M",dimensions:"22 × 15 ซม."},{id:"small",label:"S",dimensions:"17 × 12 ซม."}],materialIds:["canvas-12","lining","zipper"],materialRoles:{"canvas-12":"primary","lining":"secondary","zipper":"accessory"},offers:[{sizeId:"standard",materialId:"canvas-12",price:"75",moq:"100",tiers:[]},{sizeId:"small",materialId:"canvas-12",price:"60",moq:"100",tiers:[]}]}
 ]
};

/** Reject new ambiguity while preserving unrelated edits to legacy data. */
export function validateProductChanges(previous:Catalog,next:Catalog):string|null{
 const fold=(v:string)=>v.normalize("NFKC").trim().toLocaleLowerCase();
 for(const p of next.products){const old=previous.products.find(x=>x.id===p.id);
  if((!old||fold(old.code)!==fold(p.code))&&p.code.trim()&&next.products.some(x=>x.id!==p.id&&fold(x.code)===fold(p.code)))return "รหัสสินค้าซ้ำ: "+p.code;
  const changed=!old||["colors","colorHex","materialIds","materialRoles"].some(key=>JSON.stringify(old[key as keyof Product])!==JSON.stringify(p[key as keyof Product]));
  if(!changed||!p.colors.length)continue;
  const primary=next.materials.filter(m=>p.materialIds.includes(m.id)&&p.materialRoles[m.id]==="primary");if(!primary.length)continue;
  const unsupported=p.colors.filter(color=>!primary.some(m=>availableProductColors({...p,enabled:true,colors:[color]},{...m,enabled:true}).length));
  if(unsupported.length)return "สีที่ไม่พบในวัตถุดิบหลัก: "+unsupported.join(", ")+" · สีที่มี: "+([...new Set(primary.flatMap(m=>m.colors))].join(", ")||"ยังไม่ได้ระบุ");
 }
 return null;
}
