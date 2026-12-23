import {availablePrimaryMaterials,availableProductColors,effectiveMoq,estimateCatalog,materialDisplayName,quoteShipping,validateCatalog,type Catalog,type Product,type Material,type Size} from "@/lib/business-catalog";
import type {CustomerCatalog} from "@/lib/customer-catalog";
import {estimateDecoration} from "@/lib/catalog-decoration";
import {conversationFocus,type WebTurn} from "./conversation";
import {requiresQuote} from "@/lib/ai/knowledge-policy";
const norm=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/ออนซ์/g,"oz").replace(/[\s·]/g,"");
const money=(n:number)=>n.toLocaleString("th-TH",{maximumFractionDigits:2});
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const unique=<T>(items:T[])=>[...new Set(items)];
export const isMinimumQuestion=(s:string)=>/ขั้นต่ำ|MOQ|สั่งน้อยสุด|สั่งอย่างต่ำ|รับกี่(?:ใบ|ตัว|ชิ้น)|เริ่มที่กี่/i.test(s);
const priceQuestion=(s:string)=>requiresQuote(s)||isMinimumQuestion(s)||/รวม(?:เป็น)?เท่าไหร่|ทั้งหมดเท่าไหร่|คิด(?:เป็น)?เท่าไหร่|ยอด(?:รวม)?เท่าไหร่|กี่บาท|\d[\d,]*\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน).*เท่าไ[หร]/i.test(s);
export function wantsWebEstimate(s:string,history:WebTurn[]=[]){
 if(priceQuestion(s))return true;
 const prior=history.filter(m=>m.author==="customer"&&m.body!==s).slice(-3);
 // Continue a price-estimation exchange when the customer provides a missing
 // quantity or spec. Do not reroute a new informational question to pricing.
 return prior.some(m=>priceQuestion(m.body))&&!/มี.*อะไร|อะไรบ้าง|ต่างกัน|ทำไม|แบบไหน|หูจับ|ใช้กับ|เปลี่ยนเรื่อง/.test(s)
  && /(?:\d[\d,]*\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน)|(?:ไซ[ซ์ส์]+|size)\s*[:：]?\s*[a-z0-9]|\d+\s*(?:oz|ออนซ์))/i.test(s);
}
const finalQuote=(s:string)=>/ใบเสนอราคา|quotation|สั่งผลิตเลย|ยืนยัน(?:คำสั่งซื้อ|คำสั่งผลิต)/i.test(s);
type Selection={product:Product;size:Size|null;material:Material|null;quantity:number|null;turns:string[]};
type ParseResult<T>={values:T[];explicit:boolean};
function sizesFrom(p:Product,text:string):ParseResult<Size>{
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
 const values=available.filter(m=>{
  const full=norm(materialDisplayName(c,m)),name=norm(m.name),family=c.materialFamilies?.find(f=>f.id===m.familyId);
  if(full.length>=3&&q.includes(full))return true;
  if(m.code&&q.includes(norm(m.code)))return true;
  if(family){const f=norm(family.name);return q.includes(f)&&(name==="มาตรฐาน"||q.includes(name));}
  return name.length>=3&&q.includes(name);
 });
 // A spec alone is acceptable only when it uniquely identifies a linked material.
 if(!values.length){const spec=available.filter(m=>/\d+\s*(?:oz|ออนซ์)/i.test(m.name)&&q.includes(norm(m.name)));if(spec.length===1)return {values:spec,explicit:true};}
 const explicit=/วัตถุดิบหลัก|วัสดุ|แคนวาส|ผ้า|\d+\s*(?:oz|ออนซ์)|โพลีเอสเตอร์|ไนลอน|PVC|สปันบอนด์/i.test(text);
 return {values,explicit:explicit||values.length>0};
}
function quantityFrom(text:string):ParseResult<number>{
 if(/\d[\d,]*\s*(?:–|—|-|ถึง|หรือ|กับ|และ)\s*\d[\d,]*\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน)|\d+\.\d+\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน)/.test(text))return {values:[],explicit:true};
 const values=unique(Array.from(text.matchAll(/(?:จำนวน(?:ที่ต้องการ)?\s*[:：]?\s*([\d,]+)|(?<![\d.,])([\d,]+)\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน|pieces|pcs))/gi),m=>Number((m[1]??m[2]).replace(/,/g,"")))).filter(n=>Number.isSafeInteger(n)&&n>0&&n<=999999999);
 return {values,explicit:values.length>0||/จำนวน\s*[:：]|กี่(?:ใบ|ตัว|ชิ้น)/.test(text)};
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
export type WebEstimate={text:string;handoff:boolean};
const minimums=(p:Product)=>unique(p.offers.map(effectiveMoq).filter((n):n is number=>n!==null)).sort((a,b)=>a-b);
export function webEstimate(c:Catalog,projected:CustomerCatalog,body:string,history:WebTurn[]):WebEstimate{
 if(validateCatalog(c))return {text:"ขอให้เจ้าของร้านตรวจข้อมูลราคาก่อนนะคะ",handoff:true};
 const final=finalQuote(body),selection=pick(c,projected,body,history);
 if(!selection){
  if(isMinimumQuestion(body)){
   const lines=c.products.filter(p=>p.enabled).slice(0,12).map(p=>{const m=minimums(p);return p.name+": "+(m.length===1?money(m[0])+" หน่วย":m.length?money(m[0])+"–"+money(m[m.length-1])+" หน่วย ตามสเปก":"รอตรวจสอบ");});
   return {text:"จำนวนขั้นต่ำตามแค็ตตาล็อกค่ะ\n"+lines.join("\n")+(c.products.filter(p=>p.enabled).length>12?"\nดูสินค้าเพิ่มเติมในแค็ตตาล็อก":"")+"\nสนใจแบบไหนแจ้งชื่อหรือรหัสสินค้านะคะ",handoff:false};
  }
  return {text:final?"รับเรื่องขอใบเสนอราคาแล้วค่ะ เจ้าของร้านจะตรวจแบบและรายละเอียดก่อนยืนยันนะคะ":"สนใจสินค้ารุ่นไหนคะ แจ้งชื่อหรือรหัสสินค้า แล้วเลือกไซซ์ วัสดุ และจำนวนที่ต้องการได้เลยค่ะ",handoff:final};
 }
 const {product:p,size,material,quantity}=selection;
 if(isMinimumQuestion(body)&&(!quantity||!size||!material)){
  const offers=p.offers.filter(o=>(!size||o.sizeId===size.id)&&(!material||o.materialId===material.id));
  const mins=unique(offers.map(effectiveMoq).filter((n):n is number=>n!==null)).sort((a,b)=>a-b);
  if(mins.length)return {text:p.name+" มีขั้นต่ำ "+money(mins[0])+(mins.length>1?"–"+money(mins[mins.length-1])+" หน่วย ตามไซซ์และวัสดุ":" หน่วย")+" ค่ะ"+(quantity? "":" ต้องการสั่งจำนวนเท่าไหร่คะ"),handoff:false};
 }
 const missing=[...(!size&&p.sizes.length?["ไซซ์ ("+p.sizes.map(s=>s.label).join(", ")+")"]:[]),...(!material&&availablePrimaryMaterials(c,p).length?["วัสดุ ("+availablePrimaryMaterials(c,p).map(m=>materialDisplayName(c,m)).join(", ")+")"]:[]),...(!quantity?["จำนวน"]:[])];
 if(missing.length)return {text:"สำหรับ "+p.name+" ขอทราบ "+missing.join(" และ ")+" เพื่อคำนวณให้ตรงกับราคาที่ร้านตั้งไว้ค่ะ"+(final?" เจ้าของร้านจะตรวจสอบใบเสนอราคาจริงอีกครั้งนะคะ":""),handoff:final};
 if(!quantity)return {text:"ขอทราบจำนวนที่ต้องการก่อนนะคะ",handoff:final};
 const offer=p.offers.find(o=>o.sizeId===(size?.id??null)&&o.materialId===(material?.id??null));
 const result=estimateCatalog(c,p.id,size?.id??null,material?.id??null,quantity);
 if(result.state==="minimum")return {text:p.name+" ขั้นต่ำ "+money(offer?effectiveMoq(offer)??0:0)+" หน่วยค่ะ จำนวน "+money(quantity)+" หน่วยยังไม่ถึงขั้นต่ำ หากต้องการจำนวนน้อยกว่านี้ให้เจ้าของร้านตรวจสอบเป็นกรณีพิเศษนะคะ",handoff:final};
 if(result.state!=="priced")return {text:"สเปกหรือจำนวนนี้ยังไม่มีราคาที่กำหนดไว้อย่างชัดเจนค่ะ เจ้าของร้านจะตรวจสอบและประเมินให้นะคะ",handoff:true};
 // Use only a linked named rule explicitly stated by the customer, with no inferred
 // dimensions or number of colors. Unresolved extra work never enters the subtotal.
 const decos=(c.decorations??[]).filter(d=>d.enabled&&p.decorationIds?.includes(d.id));
 const extras:{name:string;total:number}[]=[];
 for(const d of decos){
  const matches=d.rules.filter(r=>r.label.trim()&&norm(body).includes(norm(r.label)));
  if(matches.length===1&&!/เพิ่มเติม|แก้ไข|เปลี่ยน|สองด้าน|หลายสี|เกินขนาด|ไม่เอา|ไม่ต้องการ|ไม่ต้องสกรีน|ตัดออก|ยกเลิก/.test(body.replace(/(?:รายละเอียดวัตถุดิบหลักเพิ่มเติม|Accessories ที่ต้องการเพิ่มเติม|รายละเอียดงานตกแต่งเพิ่มเติม|ความต้องการเพิ่มเติม): ไม่มี/g,""))){
   const r=matches[0],calc=estimateDecoration(c,p.id,d.id,r.id,quantity,r.colors?Number(r.colors):undefined,r.maxWidth?Number(r.maxWidth):undefined,r.maxHeight?Number(r.maxHeight):undefined);
   if(calc.state==="priced")extras.push({name:r.label,total:calc.total});
  }
 }
 const total=result.total+extras.reduce((sum,x)=>sum+x.total,0);
 const validColors=material?availableProductColors(p,material):[];
 const selectedColors=validColors.filter(color=>body.includes(color));
 const shipping=quoteShipping(p);
 return {text:[
  "ราคาประเมินเบื้องต้น (ยังไม่ใช่ใบเสนอราคาจริง)",
  p.name+(size?" · "+size.label:"")+(material?" · "+materialDisplayName(c,material):"")+(selectedColors.length===1?" · สี "+selectedColors[0]:""),
  "จำนวน "+money(quantity)+" หน่วย × "+money(result.unitPrice)+" บาท = "+money(result.total)+" บาท",
  ...extras.map(x=>x.name+" = "+money(x.total)+" บาท"),
  ...(extras.length?["รวมส่วนที่คำนวณได้ "+money(total)+" บาท"]:[]),
  shipping.label+"; ไม่รวมงานตกแต่ง/วัสดุเพิ่มเติมที่ยังไม่ยืนยัน และเงื่อนไขภาษีที่ร้านต้องตรวจสอบ",
  final?"เจ้าของร้านจะตรวจรายละเอียดและยืนยันใบเสนอราคาจริงอีกครั้งนะคะ":"หากต้องการใบเสนอราคาจริง แจ้งรายละเอียดเพิ่มเติมให้เจ้าของร้านยืนยันได้ค่ะ"
 ].join("\n"),handoff:final};
}
