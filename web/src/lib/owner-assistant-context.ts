import {shopResponseOptions,shopResponseKeys,validShopResponseSetting} from "@/lib/ai/shop-response-settings";
import {brandGroups} from "@/lib/business-brand";
import {contactFields} from "@/lib/business-contact";
export type AssistantKind="profile"|"product"|"material"|"decoration"|"policy"|"catalog"|"management";
export const profileLabels:Record<string,string>={
 name:"ชื่อร้าน",legal_name:"ชื่อบริษัท",type:"ลักษณะธุรกิจ",physical_address:"ที่อยู่",service_area:"พื้นที่บริการ",contact:"ติดต่อเพิ่มเติม",hours:"หมายเหตุเวลาให้บริการหน้าร้าน",location:"ที่ตั้งเดิม",story:"เรื่องราว",brand:"จุดเด่น",workflow:"ขั้นตอนและการเตรียมตัว",proof:"ผลงานและความน่าเชื่อถือ",files:"รายละเอียดสื่อและเอกสาร",intake:"ข้อมูลที่ต้องสอบถาม",ai_rules:"แนวทางการตอบ",privacy:"การเก็บและใช้ข้อมูล",
 ...Object.fromEntries(Object.entries(shopResponseOptions).map(([key,setting])=>[key,setting.label])),...Object.fromEntries(contactFields.map(f=>[f.key,f.label])),...Object.fromEntries(brandGroups.flatMap(g=>g.fields.map(f=>[f.key,f.label])))
};
export const assistantLabels:Record<AssistantKind,Record<string,string>>={
 profile:profileLabels,product:{name:"ชื่อสินค้า",code:"รหัสสินค้า",description:"รายละเอียดสินค้า"},material:{name:"ชื่อสเปก",code:"รหัส",spec:"รายละเอียดสเปก",unit:"หน่วย"},decoration:{name:"ชื่องานตกแต่ง",code:"รหัส",description:"รายละเอียด"},policy:{paymentTerms:"เงื่อนไขการชำระเงิน"},catalog:{},management:{}
};
export type AssistantField={key:string;label:string;value:string};
export type AssistantContext={kind:AssistantKind;target:string;title:string;fields:AssistantField[];notes?:string;priority?:number};
export type AssistantChange={key:string;label:string;before:string;value:string};
export type AssistantResult={reply:string;changes:AssistantChange[]};
export function makeAssistantFields(kind:AssistantKind,values:Record<string,unknown>,keys=Object.keys(assistantLabels[kind])):AssistantField[]{
 return keys.filter(k=>Object.hasOwn(assistantLabels[kind],k)).map(key=>({key,label:assistantLabels[kind][key],value:typeof values[key]==="string"?values[key] as string:""}));
}
export function validateAssistantContext(raw:unknown):AssistantContext|null{
 if(!raw||typeof raw!=="object")return null;const a=raw as AssistantContext;
 if(!Object.hasOwn(assistantLabels,a.kind)||typeof a.target!=="string"||a.target.length>200||typeof a.title!=="string"||a.title.length>200||!Array.isArray(a.fields)||a.fields.length>40)return null;
 if(a.fields.some(f=>!f||typeof f.key!=="string"||!Object.hasOwn(assistantLabels[a.kind],f.key)||typeof f.value!=="string"||f.value.length>10000))return null;
 if(new Set(a.fields.map(f=>f.key)).size!==a.fields.length)return null;
 if(a.notes!==undefined&&typeof a.notes!=="string")return null;
 return {kind:a.kind,target:a.target,title:a.title,fields:a.fields.map(f=>({key:f.key,label:assistantLabels[a.kind][f.key],value:f.value})),notes:a.notes?.slice(0,3500)};
}
export function parseAssistantResult(raw:unknown,ctx:AssistantContext):AssistantResult|null{
 if(!raw||typeof raw!=="object")return null;const a=raw as {reply?:unknown;changes?:unknown};
 if(typeof a.reply!=="string"||!a.reply.trim()||!Array.isArray(a.changes))return null;
 const seen=new Set<string>(),changes:AssistantChange[]=[];
 for(const c of a.changes.slice(0,12)){
  if(!c||typeof c!=="object")continue;const field=ctx.fields.find(f=>f.key===c.key);
  const max=ctx.kind==="profile"?10000:c.key==="name"||c.key==="code"?200:4000;
  if(!field||seen.has(field.key)||typeof c.value!=="string"||c.value.length>max||c.value===field.value)continue;
  const preference=(shopResponseKeys as readonly string[]).includes(field.key);
  if(preference?!validShopResponseSetting(field.key,c.value):!c.value.trim())continue;
  seen.add(field.key);changes.push({key:field.key,label:field.label,before:field.value,value:c.value});
 }
 return {reply:a.reply.trim().slice(0,6000),changes};
}
/** The visible form must still have exactly the values the user reviewed. */
export function acceptedChanges(current:AssistantContext,target:AssistantContext,changes:AssistantChange[]):Record<string,string>|null{
 if(current.kind!==target.kind||current.target!==target.target||!changes.length)return null;
 const patch:Record<string,string>={};
 for(const c of changes){const f=current.fields.find(x=>x.key===c.key);if(!f||f.value!==c.before||typeof c.value!=="string"||((shopResponseKeys as readonly string[]).includes(c.key)?!validShopResponseSetting(c.key,c.value):!c.value.trim())||!Object.hasOwn(assistantLabels[current.kind],c.key)||Object.hasOwn(patch,c.key))return null;patch[c.key]=c.value;}
 return patch;
}
