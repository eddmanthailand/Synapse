import type { Catalog } from "@/lib/business-catalog";

export type DecorationRule={id:string;label:string;colors:string;maxWidth:string;maxHeight:string;price:string;basis:"unit"|"order";notes:string};
export type Decoration={id:string;name:string;code:string;description:string;enabled:boolean;rules:DecorationRule[]};
export const emptyDecoration=():Decoration=>({id:crypto.randomUUID(),name:"",code:"",description:"",enabled:true,rules:[]});
export const emptyDecorationRule=():DecorationRule=>({id:crypto.randomUUID(),label:"",colors:"",maxWidth:"",maxHeight:"",price:"",basis:"unit",notes:""});
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const text=(v:unknown,len=400):v is string=>typeof v==="string"&&v.length<=len;
const id=(v:unknown):v is string=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(v);
const positive=(v:unknown)=>typeof v==="string"&&(v===""||(/^\d{1,5}(?:\.\d{1,2})?$/.test(v)&&Number(v)>0));
const price=(v:unknown)=>typeof v==="string"&&(v===""||/^\d{1,8}(?:\.\d{1,2})?$/.test(v));
export function validateDecoration(raw:unknown):string|null{
 if(!record(raw)||!id(raw.id)||!text(raw.name,200)||!raw.name.trim()||!text(raw.code,200)||!text(raw.description,4000)||typeof raw.enabled!=="boolean"||!Array.isArray(raw.rules)||raw.rules.length>40)return "ตรวจชื่อและข้อมูลการตกแต่ง";
 const ids=new Set<string>();
 for(const r of raw.rules){
  if(!record(r)||!id(r.id)||ids.has(r.id)||!text(r.label,200)||!r.label.trim()||!text(r.notes,4000)||typeof r.colors!=="string"||(r.colors!==""&&!/^[1-9]\d{0,2}$/.test(r.colors))||!positive(r.maxWidth)||!positive(r.maxHeight)||((r.maxWidth==="")!==(r.maxHeight===""))||!price(r.price)||!["unit","order"].includes(String(r.basis)))return "ตรวจสเปกงานตกแต่ง: ชื่อ, จำนวนสี, ขนาดทั้งสองด้าน และราคา";
  ids.add(r.id);
 }
 return null;
}
export type DecorationEstimate={state:"priced";rate:number;total:number;basis:DecorationRule["basis"]}|{state:"unavailable"|"handoff"};
/** A named, linked rule with exact known conditions only. Overlap, missing data and extra free-text conditions require review. */
export function estimateDecoration(c:Catalog,productId:string,decorationId:string,ruleId:string,qty:number,colors?:number,width?:number,height?:number):DecorationEstimate{
 const product=c.products.find(p=>p.id===productId),d=(c.decorations??[]).find(item=>item.id===decorationId);
 if(!product?.enabled||!d?.enabled||!product.decorationIds?.includes(decorationId))return {state:"unavailable"};
 if(validateDecoration(d)||!Number.isSafeInteger(qty)||qty<1)return {state:"handoff"};
 const r=d.rules.find(rule=>rule.id===ruleId);
 if(!r||r.price===""||r.notes.trim())return {state:"handoff"};
 if(r.colors&&(!Number.isSafeInteger(colors)||Number(r.colors)!==colors))return {state:"handoff"};
 if(r.maxWidth&&r.maxHeight){
  if(!Number.isFinite(width)||!Number.isFinite(height)||width!<=0||height!<=0)return {state:"handoff"};
  const actual=[width!,height!].sort((a,b)=>a-b),limit=[Number(r.maxWidth),Number(r.maxHeight)].sort((a,b)=>a-b);
  if(actual[0]>limit[0]||actual[1]>limit[1])return {state:"handoff"};
 }
 const cents=Math.round(Number(r.price)*100);return {state:"priced",rate:cents/100,total:cents*(r.basis==="unit"?qty:1)/100,basis:r.basis};
}
export const decorationRuleLabel=(r:DecorationRule)=>[r.label,r.colors?r.colors+" สี":"",r.maxWidth&&r.maxHeight?"ไม่เกิน "+r.maxWidth+" × "+r.maxHeight+" ซม.":"",r.price!==""?r.price+" บาท/"+(r.basis==="unit"?"ชิ้น":"งาน"):"รอประเมิน"].filter(Boolean).join(" · ");
export const demoDecorations:Decoration[]=[
 {id:"screen",name:"สกรีนซิลค์สกรีน",code:"DEC-001",description:"พิมพ์ลายหรือโลโก้บนกระเป๋า",enabled:true,rules:[{id:"screen-one-a4",label:"สกรีน 1 สี ไม่เกิน A4",colors:"1",maxWidth:"21",maxHeight:"29.7",price:"30",basis:"unit",notes:""}]},
 {id:"embroidery",name:"ปักโลโก้",code:"DEC-002",description:"งานปักตามแบบลูกค้า",enabled:true,rules:[{id:"embroidery-custom",label:"ปักตามแบบ",colors:"",maxWidth:"",maxHeight:"",price:"",basis:"unit",notes:"ตรวจแบบและจำนวนฝีเข็มก่อนเสนอราคา"}]},
 {id:"transfer",name:"พิมพ์ทรานสเฟอร์",code:"DEC-003",description:"พิมพ์ลายหลายสีตามไฟล์",enabled:true,rules:[{id:"transfer-a5",label:"งานพิมพ์ไม่เกิน A5",colors:"",maxWidth:"14.8",maxHeight:"21",price:"45",basis:"unit",notes:""}]}
];
