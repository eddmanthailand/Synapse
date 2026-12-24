import {productPairs,availablePrimaryMaterials,availableProductColors,effectiveMoq,estimateCatalog,materialDisplayName,quoteShipping,validateCatalog,type Catalog,type Product,type Material,type Size,type Offer} from "@/lib/business-catalog";
import type {CustomerCatalog} from "@/lib/customer-catalog";
import {estimateDecoration} from "@/lib/catalog-decoration";
import {conversationFocus,mentionedProducts,type WebTurn} from "./conversation";
import {requiresQuote} from "@/lib/ai/knowledge-policy";
import {quoteText} from "./quote-language";
const norm=(s:string)=>quoteText(s).toLowerCase().replace(/ออนซ์/g,"oz").replace(/canvas/g,"แคนวาส").replace(/[\s·]/g,"");
const money=(n:number)=>n.toLocaleString("th-TH",{maximumFractionDigits:2});
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const unique=<T>(items:T[])=>[...new Set(items)];
export const isMinimumQuestion=(s:string)=>/ขั้นต่ำ|MOQ|สั่งน้อยสุด|สั่งอย่างต่ำ|รับกี่(?:ใบ|ตัว|ชิ้น)|เริ่มที่กี่/i.test(s);
const priceQuestion=(s:string)=>requiresQuote(quoteText(s))||isMinimumQuestion(s)||/ขอ(?:ส่วนลด|ราคาพิเศษ)|ลดราคาให้|ต่อรองราคา/.test(s)||/รวม(?:เป็น)?เท่าไหร่|ทั้งหมดเท่าไหร่|คิด(?:เป็น)?เท่าไหร่|ยอด(?:รวม)?เท่าไหร่|กี่บาท|\d[\d,]*\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน).*เท่าไ[หร]/i.test(s);
export function wantsWebEstimate(s:string,history:WebTurn[]=[]){
 s=quoteText(s);
 if(priceQuestion(s))return true;
 const prior=history.filter(m=>m.author==="customer"&&m.body!==s).slice(-3);
 // Continue a price-estimation exchange when the customer provides a missing
 // quantity or spec. Do not reroute a new informational question to pricing.
 return prior.some(m=>priceQuestion(m.body))&&!/มี.*อะไร|อะไรบ้าง|ต่างกัน|ทำไม|แบบไหน|หูจับ|ใช้กับ|เปลี่ยนเรื่อง/.test(s)
  && /(?:\d[\d,]*\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน)|(?:ไซ[ซ์ส์]+|size)\s*[:：]?\s*[a-z0-9]|\d+\s*(?:oz|ออนซ์)|(?:เปลี่ยนเป็น|เอา|เลือก|ขอ)\s*สี)/i.test(s);
}
const finalQuote=(s:string)=>/ใบเสนอราคา|quotation|สั่งผลิตเลย|ยืนยัน(?:คำสั่งซื้อ|คำสั่งผลิต)/i.test(s);
type Selection={product:Product;size:Size|null;material:Material|null;quantity:number|null;turns:string[]};
type ParseResult<T>={values:T[];explicit:boolean};
function sizesFrom(p:Product,text:string):ParseResult<Size>{
 text=quoteText(text);
 const explicit=/ไซ[ซ์ส์]|size|ขนาด|(?:เอา|เลือก)\s*[a-z]{1,4}\b|\b(?:XS|S|M|L|XL|XXL)\b/i.test(text);
 const vals=p.sizes.filter(s=>{
  const label=s.label.replace(/\s*\([^)]*\)/g,"").trim();
  if(!label)return false;
  if(/^[a-z0-9]{1,5}$/i.test(label)){
   const r=new RegExp("(?:ไซ[ซ์ส์]+|size|ขนาด)\\s*[:：]?\\s*"+escape(label)+"(?![a-z0-9])|(?<![a-z0-9])"+escape(label)+"(?=\\s*[·×xX]\\s*\\d|\\s*\\d[\\d,]*\\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน))","i");
   return r.test(text)||(explicit&&new RegExp("(?<![a-z0-9])"+escape(label)+"(?![a-z0-9])","i").test(text));
  }
  return norm(text).includes(norm(label))||!!s.dimensions&&norm(text).includes(norm(s.dimensions));
 });
 return {values:vals,explicit:explicit||vals.length>0};
}
function materialsFrom(c:Catalog,p:Product,text:string):ParseResult<Material>{
 const q=norm(text),available=availablePrimaryMaterials(c,p);
 const aliases=(name:string)=>[norm(name),...(name.includes("ผ้าดิบไม่ฟอก")?["ผ้าดิบ"]:[])];
 const families=(c.materialFamilies??[]).filter(f=>aliases(f.name).some(a=>q.includes(a)));
 const allowed=available.filter(m=>!families.length||families.some(f=>f.id===m.familyId));
 const values=allowed.filter(m=>{
  const full=norm(materialDisplayName(c,m)),name=norm(m.name),family=c.materialFamilies?.find(f=>f.id===m.familyId);
  if(full.length>=3&&q.includes(full))return true;
  if(m.code&&q.includes(norm(m.code)))return true;
  if(family){return aliases(family.name).some(f=>q.includes(f))&&(name==="มาตรฐาน"||q.includes(name));}
  return name.length>=3&&q.includes(name);
 });
 // A spec alone is acceptable only when it uniquely identifies a linked material.
 if(!values.length&&(!/โพลีเอสเตอร์|ไนลอน|PVC|สปันบอนด์|หนัง|ผ้าไหม|ผ้ายีนส์|ผ้าดิบ|แคนวาส/i.test(q)||families.length)){const spec=allowed.filter(m=>/\d+\s*(?:oz|ออนซ์)/i.test(m.name)&&q.includes(norm(m.name)));if(spec.length===1)return {values:spec,explicit:true};}
 const explicit=/วัตถุดิบหลัก|วัสดุ|แคนวาส|ผ้า|\d+\s*(?:oz|ออนซ์)|โพลีเอสเตอร์|ไนลอน|PVC|สปันบอนด์/i.test(text);
 return {values,explicit:explicit||values.length>0};
}
function quantityFrom(text:string):ParseResult<number>{
 if(/(?:หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน)\s*(?:ถึง|หรือ)\s*(?:หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน)/.test(text))return {values:[],explicit:true};
 text=quoteText(text);
 if(/[-−]\s*\d[\d,]*\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน|pcs)/i.test(text))return {values:[],explicit:true};
 if(/\d[\d,]*\s*(?:–|—|-|ถึง|หรือ|กับ|และ)\s*\d[\d,]*\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน)|\d+\.\d+\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน)/.test(text))return {values:[],explicit:true};
 const raw=unique(Array.from(text.matchAll(/(?:จำนวน(?:ที่ต้องการ)?\s*[:：]?\s*([\d,]+)|(?<![\d.,])([\d,]+)\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน|pieces|pcs))/gi),m=>Number((m[1]??m[2]).replace(/,/g,""))));
 const values=raw.every(n=>Number.isSafeInteger(n)&&n>0&&n<=999999999)?raw:[];
 return {values,explicit:raw.length>0||/จำนวน\s*[:：]|กี่(?:ใบ|ตัว|ชิ้น)/.test(text)};
}
function latestValue<T>(turns:string[],parse:(s:string)=>ParseResult<T>,fallback:T|null=null):T|null{
 for(let i=turns.length-1;i>=0;i--){const result=parse(turns[i]);if(result.values.length===1)return result.values[0];if(result.values.length>1||result.explicit)return null;}
 return fallback;
}
function pick(c:Catalog,projected:CustomerCatalog,body:string,history:WebTurn[]):Selection|null{
 const focus=conversationFocus(projected,body,history);
 if(!focus)return null;
 const p=c.products.find(p=>p.enabled&&p.id===focus.product.id);if(!p)return null;
 const turns=focus.customerTurns;
 const available=availablePrimaryMaterials(c,p);
 const size=latestValue(turns,t=>sizesFrom(p,t),p.sizes.length===1?p.sizes[0]:null);
 const material=latestValue(turns,t=>materialsFrom(c,p,t),available.length===1?available[0]:null);
 return {product:p,size,material,quantity:latestValue(turns,quantityFrom),turns};
}
// Color requests must match the actual published product/material choices, not
// merely the colors offered by some other product. Decoration colors are separate.
const basicColors=["กรมท่า","น้ำเงิน","เขียวเข้ม","ฟ้า","เขียว","เหลือง","แดง","ชมพู","ส้ม","ม่วง","เทา","ขาว","ดำ","ครีม","ธรรมชาติ","เบจ","น้ำตาล","ทอง","เงิน"];
function selectedColorRequest(c:Catalog,material:Material|null,turns:string[]){
 const known=unique([...c.materials.flatMap(m=>m.colors),...basicColors]).sort((a,b)=>b.length-a.length);
 for(let i=turns.length-1;i>=0;i--){
  let text=quoteText(turns[i]).split(/งานตกแต่ง:|สกรีน|ปักโลโก้|พิมพ์ทรานสเฟอร์/i)[0];
  // An explicit correction supersedes earlier color mentions in the same turn.
  // Keep every requested color after the correction for catalog validation.
  const correction=Array.from(text.matchAll(/(?:เปลี่ยน|แก้)(?:สี)?\s*(?:เป็น|เลือก|ใช้)\s*(?=สี)/g)).pop();
  if(correction)text=text.slice((correction.index??0)+correction[0].length);
  const found:string[]=[];let unknown=false;
  for(const m of text.matchAll(/สี(?:หลัก)?\s*[:：]?\s*([^\n,;]*?)(?=สี|[\n,;]|$)/g)){
   const tail=m[1].trim();
   if(/^(?:อะไร|ไหน|ใด|ที่|ให้เลือก|ขอคำแนะนำ|ยังไม่|เดียว|ไม่ระบุ|หลายสี|[0-9])/i.test(tail))continue;
   const hit=known.find(k=>tail.startsWith(k));if(hit){found.push(hit);for(const other of known)if(other!==hit&&new RegExp("(?:\\s|กับ|และ|หรือ)"+escape(other)).test(tail))found.push(other);}
   else if(tail&&!/^(?:และ|หรือ|ตาม|วัสดุ|ได้|ของ|เหมาะ|มี|รวม|ต่าง)/.test(tail))unknown=true;
  }
  if(found.length||unknown)return {colors:unique(found),unknown};
 }
 return {colors:[] as string[],unknown:false};
}
function checkColor(c:Catalog,p:Product,material:Material|null,turns:string[]){
 if(!material)return {error:null as string|null,colors:[] as string[]};
 const {colors,unknown}=selectedColorRequest(c,material,turns),valid=availableProductColors(p,material);
 if(unknown||colors.some(k=>!valid.includes(k)))return {error:"สีที่ระบุยังไม่ตรงกับตัวเลือกของ "+materialDisplayName(c,material)+" สำหรับ "+p.name+" ค่ะ สีที่เลือกได้คือ "+(valid.join(", ")||"ยังไม่กำหนด")+" ต้องการสีไหนคะ",colors:[] as string[]};
 return {error:null as string|null,colors};
}
function offerTerms(o:Offer,qty:number){
 const min=effectiveMoq(o),tier=o.tiers.find(t=>qty>=Number(t.min)&&(t.max===""||qty<=Number(t.max)));
 return (min!==null?"ขั้นต่ำ "+money(min)+" หน่วย":"ยังไม่ระบุขั้นต่ำ")+(tier?" · ขั้นราคา "+money(Number(tier.min))+(tier.max?"–"+money(Number(tier.max)):" ขึ้นไป")+" หน่วย":" · ราคาคงที่ตามสเปก");
}
type Line={product:Product;size:Size|null;material:Material|null;quantity:number;colors:string[]};
type MultiResult={lines:Line[]}|{clarify:string}|null;
function multiLines(c:Catalog,projected:CustomerCatalog,body:string,history:WebTurn[]):MultiResult{
 const text=quoteText(body);if(/[-−]\s*\d[\d,]*\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน|pcs)/i.test(text))return {clarify:"ขอจำนวนที่เป็นบวกแต่ละรายการนะคะ"};
 const focus=conversationFocus(projected,body,history),explicit=mentionedProducts(projected,body);
 const p0=focus?c.products.find(p=>p.id===focus.product.id&&p.enabled):explicit.length===1?c.products.find(p=>p.id===explicit[0].id&&p.enabled):null;
 // Structured customer catalog allocation records each size and quantity, followed
 // by its checked total. Multiple materials with no per-line assignment are custom.
 const allocation=text.match(/จำนวนแยกตามไซซ์:\s*\n([\s\S]*?)\nจำนวนรวม:\s*([\d,]+)\s*หน่วย/);
 if(allocation){
  if(!p0)return {clarify:"ขอชื่อสินค้าที่ต้องการก่อนนะคะ"};
  const material=materialsFrom(c,p0,text.split("จำนวนแยกตามไซซ์:")[0]);if(material.values.length!==1)return {clarify:"เลือกวัสดุหลักหนึ่งสเปกสำหรับแต่ละไซซ์ก่อนนะคะ หากใช้หลายวัสดุในชิ้นเดียวขอให้ระบุส่วนที่ใช้เพื่อให้ร้านตรวจสอบค่ะ"};
  const lines:Line[]=[];for(const row of allocation[1].split("\n").filter(Boolean)){
   const size=sizesFrom(p0,row),qty=quantityFrom(row);
   if(size.values.length!==1||qty.values.length!==1)return {clarify:"ขอจำนวนแยกให้ครบทุกไซซ์ก่อนนะคะ"};
   const color=checkColor(c,p0,material.values[0],[text]);if(color.error)return {clarify:color.error};
   lines.push({product:p0,size:size.values[0],material:material.values[0],quantity:qty.values[0],colors:color.colors});
  }
  if(!lines.length||lines.reduce((n,l)=>n+l.quantity,0)!==Number(allocation[2].replace(/,/g,"")))return {clarify:"จำนวนรวมกับจำนวนแยกตามไซซ์ยังไม่ตรงกันค่ะ ขอให้ตรวจยอดอีกครั้งนะคะ"};
  return {lines};
 }
 const quantities=Array.from(text.matchAll(/(?<![\d.,])([\d,]+)\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน|pieces|pcs)/gi));
 if(quantities.length<2)return null;
 if(/(?:หรือ|เทียบ|ต่างกัน|ประมาณ|ถึง)\s*\d|\d[\d,]*\s*(?:–|—|-|ถึง|หรือ|กับ|และ)\s*\d/.test(text))return null;
 const lines:Line[]=[];let pos=0,p=p0,previousMat:Material|null=null,previousSize:Size|null=null;
 for(const q of quantities){
  const segment=text.slice(pos,(q.index??0)+q[0].length);
  pos=(q.index??0)+q[0].length;
  const mentioned=mentionedProducts(projected,segment);if(mentioned.length>1)return {clarify:"ขอแยกชื่อสินค้าและจำนวนแต่ละรายการก่อนนะคะ"};
  if(mentioned.length===1){const next=c.products.find(x=>x.enabled&&x.id===mentioned[0].id);if(!next)return {clarify:"ยังไม่พบสินค้านี้ในแค็ตตาล็อกค่ะ"};if(next.id!==p?.id){previousMat=null;previousSize=null;}p=next;}
  if(!p)return {clarify:"ขอระบุว่าสินค้าและจำนวนแต่ละรายการเป็นแบบไหนก่อนนะคะ"};
  const sizes=sizesFrom(p,segment),mats=materialsFrom(c,p,segment);
  // Each numbered row must distinguish a size, material or product; do not sum
  // two hypothetical quantity comparisons as though they were an order.
  if(lines.length&&!sizes.values.length&&!mats.values.length&&!mentioned.length)return null;
  const size:Size|null=sizes.values.length===1?sizes.values[0]:sizes.explicit?null:previousSize??(p.sizes.length===1?p.sizes[0]:null);
  const primary=availablePrimaryMaterials(c,p),common=materialsFrom(c,p,text),material:Material|null=mats.values.length===1?mats.values[0]:mats.explicit?null:previousMat??(explicit.length<=1&&common.values.length===1?common.values[0]:primary.length===1?primary[0]:null);
  if(!size&&p.sizes.length||!material&&primary.length)return {clarify:"ขอจับคู่ไซซ์และวัสดุกับจำนวนของแต่ละรายการให้ชัดก่อนนะคะ เช่น ไซซ์ M ผ้า 12 oz 100 ใบ"};
  const qty=Number(q[1].replace(/,/g,""));if(!Number.isSafeInteger(qty)||qty<1||qty>999999999)return {clarify:"ขอจำนวนที่ถูกต้องสำหรับแต่ละรายการนะคะ"};
  const color=checkColor(c,p,material,[segment]);if(color.error)return {clarify:color.error};
  lines.push({product:p,size,material,quantity:qty,colors:color.colors});previousMat=material;previousSize=size;
 }
 if(lines.length>10)return {clarify:"ขอแบ่งรายการไม่เกิน 10 รายการต่อครั้งเพื่อให้คำนวณและตรวจได้ถูกต้องค่ะ"};
 return {lines};
}
function multiEstimate(c:Catalog,lines:Line[],body:string,final:boolean):WebEstimate{
 // Same product/size/material tier is calculated on the combined quantity for that
 // exact pair only; no merging between distinct size/material combinations.
 const grouped=new Map<string,Line>();for(const l of lines){
  const key=JSON.stringify([l.product.id,l.size?.id??null,l.material?.id??null]);const old=grouped.get(key);
  if(old){old.quantity+=l.quantity;old.colors=unique([...old.colors,...l.colors]);}else grouped.set(key,{...l});
 }
 const rows:string[]=[];let totalCents=0,totalQty=0;
 for(const l of grouped.values()){
  const o=productPairs(l.product).find(o=>o.sizeId===(l.size?.id??null)&&o.materialId===(l.material?.id??null));
  const label=l.product.name.slice(0,100)+" · "+(l.size?.label??"มาตรฐาน").slice(0,70)+" · "+(l.material?materialDisplayName(c,l.material):"มาตรฐาน").slice(0,80);
  const result=estimateCatalog(c,l.product.id,l.size?.id??null,l.material?.id??null,l.quantity);
  if(result.state==="minimum")return {text:label+" ต้องสั่งขั้นต่ำ "+(o?effectiveMoq(o):"ตามที่ร้านกำหนด")+" หน่วย แต่ระบุ "+l.quantity+" หน่วยค่ะ ต้องการปรับจำนวนรายการนี้ไหมคะ",handoff:final};
  if(result.state!=="priced")return {text:"ยังไม่มีราคาที่กำหนดสำหรับ "+label+" จึงยังรวมยอดไม่ได้ค่ะ ขอให้เจ้าของร้านตรวจสอบรายการนี้ก่อนนะคะ",handoff:true};
  rows.push(label+(l.colors.length?" · สี "+l.colors.join(", "):"")+"\n"+money(l.quantity)+" × "+money(result.unitPrice)+" = "+money(result.total)+" บาท"+(o?" ("+offerTerms(o,l.quantity)+")":""));
  const cents=Math.round(result.total*100);if(!Number.isSafeInteger(cents)||!Number.isSafeInteger(totalCents+cents))return {text:"ยอดรวมเกินขอบเขตที่คำนวณอัตโนมัติได้ค่ะ ขอให้เจ้าของร้านตรวจสอบก่อนนะคะ",handoff:true};totalCents+=cents;totalQty+=l.quantity;
 }
 // Apply fixed decoration to every explicitly selected item only when the
 // request says all pieces; otherwise keep base subtotal and clarify scope.
 const extras:string[]=[];let extraCents=0;const orderRules=new Set<string>();
 if(/(?:ทุกใบ|ทุกตัว|ทุกชิ้น|ทุกไซซ์|ทุกรายการ)/.test(body)){
  const perProduct=new Map<string,{product:Product;qty:number}>();
  for(const l of grouped.values()){const old=perProduct.get(l.product.id);if(old)old.qty+=l.quantity;else perProduct.set(l.product.id,{product:l.product,qty:l.quantity});}
  for(const {product,qty} of perProduct.values())for(const e of decorationCosts(c,product,qty,body)){if(e.basis==="order"&&orderRules.has(e.key))continue;if(e.basis==="order")orderRules.add(e.key);extras.push((e.basis==="order"?"ต่อออเดอร์":product.code)+" "+e.name+" = "+money(e.total)+" บาท");extraCents+=Math.round(e.total*100);}
 }
 const total=totalCents/100,extraTotal=extraCents/100;
 const shipping=unique([...grouped.values()].map(l=>quoteShipping(l.product).label)).join("; ");
 const asksDecor=/สกรีน|ปัก|พิมพ์|ตกแต่ง/.test(body)&&!/งานตกแต่ง:\s*ไม่ระบุ/.test(body);
 return {text:["ประเมินราคาเบื้องต้นให้แล้วค่ะ (ยังไม่ใช่ใบเสนอราคาจริง)","คิดขั้นราคาแยกตามคู่ไซซ์และวัสดุที่เลือก:",...rows,"รวม "+money(totalQty)+" หน่วย: "+money(total)+" บาท",...extras,...(extras.length?["รวมส่วนที่คำนวณได้ "+money(total+extraTotal)+" บาท"]:[]),shipping+"; ค่าตกแต่ง/อุปกรณ์และภาษีที่ยังไม่ยืนยันไม่รวมในยอดนี้"+(asksDecor&&!extras.length?" รบกวนระบุว่างานตกแต่งใช้กับรายการใดและสเปกเท่าไหร่คะ":""),final?"เจ้าของร้านจะตรวจรายละเอียดและออกใบเสนอราคาจริงให้อีกครั้งนะคะ":"ถ้าต้องการใบเสนอราคาจริง แจ้งให้ร้านตรวจยืนยันได้เลยค่ะ"].join("\n"),handoff:final};
}
function decorationCosts(c:Catalog,p:Product,quantity:number,body:string){
 const extras:{name:string;total:number;basis:"unit"|"order";key:string}[]=[];
 for(const d of (c.decorations??[]).filter(d=>d.enabled&&p.decorationIds?.includes(d.id))){
  const matches=d.rules.filter(r=>r.label.trim()&&norm(body).includes(norm(r.label)));
  // Require exact rule, or unequivocal technique, color and paper dimensions.
  const technique=/สกรีน/.test(d.name)?"สกรีน":/ทรานสเฟอร์/.test(d.name)?"ทรานสเฟอร์":d.name;
  const clause=body.slice(Math.max(0,body.indexOf(technique)));
  const paper=/A4/i.test(clause)?[21,29.7]:/A5/i.test(clause)?[14.8,21]:null;
  const explicitDim=clause.match(/(\d+(?:\.\d+)?)\s*[×xX]\s*(\d+(?:\.\d+)?)\s*(?:ซม\.?|cm)/i);
  const dims=explicitDim?[Number(explicitDim[1]),Number(explicitDim[2])]:paper;
  const col=clause.match(/(\d+)\s*สี/);
  const colors=col?Number(col[1]):/สีเดียว|หนึ่งสี/.test(clause)?1:undefined;
  if(/ไม่เอา|ไม่ต้องการ|ไม่ต้องสกรีน|ตัดออก|ยกเลิก|สองด้าน|หลายสี|เกินขนาด|ใหญ่กว่า\s*A[45]|(?<!ไม่)เกิน\s*A[45]|A3/i.test(clause)||unique(Array.from(clause.matchAll(/(\d+)\s*สี/g),m=>m[1])).length>1)continue;
  if(matches.length===1){
   const r=matches[0],calc=estimateDecoration(c,p.id,d.id,r.id,quantity,colors??(r.colors?Number(r.colors):undefined),dims?.[0]??(r.maxWidth?Number(r.maxWidth):undefined),dims?.[1]??(r.maxHeight?Number(r.maxHeight):undefined));
   if(calc.state==="priced")extras.push({name:r.label,total:calc.total,basis:calc.basis,key:d.id+":"+r.id});
  }else if(matches.length===0&&body.includes(technique)&&dims){
   const candidates=d.rules.map(r=>({r,calc:estimateDecoration(c,p.id,d.id,r.id,quantity,colors,dims[0],dims[1])})).filter(x=>x.calc.state==="priced");
   if(candidates.length===1&&candidates[0].calc.state==="priced")extras.push({name:candidates[0].r.label,total:candidates[0].calc.total,basis:candidates[0].calc.basis,key:d.id+":"+candidates[0].r.id});
  }
 }
 return extras;
}
export type WebEstimate={text:string;handoff:boolean};
const minimums=(c:Catalog,p:Product)=>unique(productPairs(p).filter(o=>o.materialId===null||availablePrimaryMaterials(c,p).some(m=>m.id===o.materialId)).map(effectiveMoq).filter((n):n is number=>n!==null)).sort((a,b)=>a-b);
export function webEstimate(c:Catalog,projected:CustomerCatalog,body:string,history:WebTurn[],allowPreliminary=true):WebEstimate{
 if(validateCatalog(c))return {text:"ขอให้เจ้าของร้านตรวจข้อมูลราคาก่อนนะคะ",handoff:true};
 const final=finalQuote(body);
 if(/ขอ(?:ส่วนลด|ราคาพิเศษ)|ลดราคาให้|ต่อรองราคา|ราคา[^\n]{0,20}\d[\d,.]*\s*บาท(?:ได้ไหม|ได้มั้ย)/i.test(body))return {text:"ราคาพิเศษต้องให้เจ้าของร้านตรวจและอนุมัติก่อนค่ะ จะส่งรายละเอียดให้เจ้าของร้านนะคะ",handoff:true};
 if(!allowPreliminary){
  // Pure MOQ questions disclose the verified minimum, not a price. A price,
  // discount, final quote or follow-up estimate is reviewed by the Owner.
  if(!final&&isMinimumQuestion(body)&&!requiresQuote(body)&&!/กี่บาท|ราคา|ยอด|คิดเท่า|รวม.*เท่า/i.test(body)){
   const selected=pick(c,projected,body,history);
   const products=selected?[selected.product]:c.products.filter(p=>p.enabled);
   const lines=products.slice(0,12).map(p=>{
    const offers=productPairs(p).filter(o=>(!selected?.size||o.sizeId===selected.size.id)&&(!selected?.material||o.materialId===selected.material.id)&&(o.materialId===null||availablePrimaryMaterials(c,p).some(m=>m.id===o.materialId)));
    const mins=unique(offers.map(effectiveMoq).filter((n):n is number=>n!==null)).sort((a,b)=>a-b);
    return p.name+": "+(mins.length===1?money(mins[0])+" หน่วย":mins.length?money(mins[0])+"–"+money(mins.at(-1)!)+" หน่วย ตามสเปก":"ยังไม่ได้กำหนดขั้นต่ำ");
   });
   return {text:"จำนวนขั้นต่ำตามข้อมูลร้านค่ะ\n"+lines.join("\n")+(products.length>12?"\nดูสินค้าเพิ่มเติมในแค็ตตาล็อก":"") ,handoff:false};
  }
  return {text:"ขอให้เจ้าของร้านตรวจรายละเอียดและประเมินราคาก่อนนะคะ จะแจ้งกลับในแชทนี้ค่ะ",handoff:true};
 }
 const multi=multiLines(c,projected,body,history);if(multi){if("clarify" in multi)return {text:multi.clarify,handoff:false};return multiEstimate(c,multi.lines,body,final);}
 const selection=pick(c,projected,body,history);
 if(!selection){
  if(isMinimumQuestion(body)){
   const lines=c.products.filter(p=>p.enabled).slice(0,12).map(p=>{const m=minimums(c,p);return p.name+": "+(m.length===1?money(m[0])+" หน่วย":m.length?money(m[0])+"–"+money(m[m.length-1])+" หน่วย ตามสเปก":"รอตรวจสอบ");});
   return {text:"จำนวนขั้นต่ำตามแค็ตตาล็อกค่ะ\n"+lines.join("\n")+(c.products.filter(p=>p.enabled).length>12?"\nดูสินค้าเพิ่มเติมในแค็ตตาล็อก":"")+"\nสนใจแบบไหนแจ้งชื่อหรือรหัสสินค้านะคะ",handoff:false};
  }
  return {text:final?"รับเรื่องขอใบเสนอราคาแล้วค่ะ เจ้าของร้านจะตรวจแบบและรายละเอียดก่อนยืนยันนะคะ":"สนใจสินค้ารุ่นไหนคะ แจ้งชื่อหรือรหัสสินค้า แล้วเลือกไซซ์ วัสดุ และจำนวนที่ต้องการได้เลยค่ะ",handoff:final};
 }
 const {product:p,size,material,quantity,turns}=selection;
 if(isMinimumQuestion(body)&&(!quantity||!size||!material)){
  const offers=productPairs(p).filter(o=>(!size||o.sizeId===size.id)&&(!material||o.materialId===material.id)&&(o.materialId===null||availablePrimaryMaterials(c,p).some(m=>m.id===o.materialId)));
  const mins=unique(offers.map(effectiveMoq).filter((n):n is number=>n!==null)).sort((a,b)=>a-b);
  if(mins.length)return {text:p.name+" มีขั้นต่ำ "+money(mins[0])+(mins.length>1?"–"+money(mins[mins.length-1])+" หน่วย ตามไซซ์และวัสดุ":" หน่วย")+" ค่ะ"+(quantity? "":" ต้องการสั่งจำนวนเท่าไหร่คะ"),handoff:false};
 }
 const missing=[...(!size&&p.sizes.length?["ไซซ์ ("+p.sizes.map(s=>s.label).join(", ")+")"]:[]),...(!material&&availablePrimaryMaterials(c,p).length?["วัสดุ ("+availablePrimaryMaterials(c,p).map(m=>materialDisplayName(c,m)).join(", ")+")"]:[]),...(!quantity?["จำนวน"]:[])];
 if(missing.length)return {text:"สำหรับ "+p.name+" ขอทราบ "+missing[0]+" เพื่อคำนวณให้ตรงกับราคาที่ร้านตั้งไว้ค่ะ"+(final?" เจ้าของร้านจะตรวจสอบใบเสนอราคาจริงอีกครั้งนะคะ":""),handoff:final};
 if(!quantity)return {text:"ขอทราบจำนวนที่ต้องการก่อนนะคะ",handoff:final};
 const colorCheck=checkColor(c,p,material,turns);
 if(colorCheck.error)return {text:colorCheck.error,handoff:false};
 const offer=productPairs(p).find(o=>o.sizeId===(size?.id??null)&&o.materialId===(material?.id??null));
 const result=estimateCatalog(c,p.id,size?.id??null,material?.id??null,quantity);
 if(result.state==="minimum")return {text:p.name+" ขั้นต่ำ "+money(offer?effectiveMoq(offer)??0:0)+" หน่วยค่ะ จำนวน "+money(quantity)+" หน่วยยังไม่ถึงขั้นต่ำ หากต้องการจำนวนน้อยกว่านี้ให้เจ้าของร้านตรวจสอบเป็นกรณีพิเศษนะคะ",handoff:final};
 if(result.state!=="priced")return {text:"สเปกหรือจำนวนนี้ยังไม่มีราคาที่กำหนดไว้อย่างชัดเจนค่ะ เจ้าของร้านจะตรวจสอบและประเมินให้นะคะ",handoff:true};
 // Use only a linked named rule explicitly stated by the customer, with no inferred
 // dimensions or number of colors. Unresolved extra work never enters the subtotal.
 const extras=decorationCosts(c,p,quantity,body);
 const totalCents=Math.round(result.total*100)+extras.reduce((sum,x)=>sum+Math.round(x.total*100),0);
 if(!Number.isSafeInteger(totalCents))return {text:"ยอดเกินขอบเขตการคำนวณอัตโนมัติค่ะ ให้เจ้าของร้านตรวจสอบก่อนนะคะ",handoff:true};
 const total=totalCents/100;
 const selectedColors=colorCheck.colors;
 const shipping=quoteShipping(p);
 return {text:[
  "ราคาประเมินเบื้องต้น (ยังไม่ใช่ใบเสนอราคาจริง)",
  p.name+(size?" · "+size.label:"")+(material?" · "+materialDisplayName(c,material):"")+(selectedColors.length===1?" · สี "+selectedColors[0]:""),
  "จำนวน "+money(quantity)+" หน่วย × "+money(result.unitPrice)+" บาท = "+money(result.total)+" บาท",
  ...(offer?[offerTerms(offer,quantity)]:[]),
  ...extras.map(x=>x.name+" = "+money(x.total)+" บาท"),
  ...(extras.length?["รวมส่วนที่คำนวณได้ "+money(total)+" บาท"]:[]),
  shipping.label+"; ไม่รวมงานตกแต่ง/วัสดุเพิ่มเติมที่ยังไม่ยืนยัน และเงื่อนไขภาษีที่ร้านต้องตรวจสอบ",
  final?"เจ้าของร้านจะตรวจรายละเอียดและยืนยันใบเสนอราคาจริงอีกครั้งนะคะ":"หากต้องการใบเสนอราคาจริง แจ้งรายละเอียดเพิ่มเติมให้เจ้าของร้านยืนยันได้ค่ะ"
 ].join("\n"),handoff:final};
}
