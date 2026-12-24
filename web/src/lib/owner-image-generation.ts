import type {Catalog,Product} from "@/lib/business-catalog";
import type {CatalogImage} from "@/lib/catalog-media";
export const imageBucket='business-sandbox-owner-images';
export const imageMaxBytes=8_000_000;
export const pngMagic=[137,80,78,71,13,10,26,10];
export function isSafePng(bytes:Uint8Array){return bytes.length>=33&&bytes.length<=imageMaxBytes&&pngMagic.every((n,i)=>bytes[i]===n)&&String.fromCharCode(...bytes.slice(12,16))==='IHDR'&&new DataView(bytes.buffer,bytes.byteOffset).getUint32(16)>0&&new DataView(bytes.buffer,bytes.byteOffset).getUint32(16)<=4096&&new DataView(bytes.buffer,bytes.byteOffset).getUint32(20)>0&&new DataView(bytes.buffer,bytes.byteOffset).getUint32(20)<=4096;}
export function parseImageUsage(result:unknown,headers:Headers){const r=result as {usage?:{cost?:number;prompt_tokens?:number;completion_tokens?:number}};const u=r?.usage;const generation=headers.get('X-Generation-Id'),provider=headers.get('X-Provider-Name');if(!generation||!provider||typeof u?.cost!=='number'||!Number.isFinite(u.cost)||u.cost<0||!Number.isSafeInteger(u.prompt_tokens)||!Number.isSafeInteger(u.completion_tokens)||u.prompt_tokens!<0||u.completion_tokens!<0)return null;return {generation,provider,cost:u.cost,input:u.prompt_tokens!,output:u.completion_tokens!};}
/** Only explicit visual creation/edit commands entered by the authenticated Owner. */
export function imageCommand(text:string):"generate"|"edit"|null{
 const s=text.trim().replace(/^(?:ช่วย|กรุณา|ขอให้|ลอง)\s*/,"");
 if(/(?:วิเคราะห์|อ่าน|อธิบาย|ตรวจสอบ|แนะนำ|วิธี|ทำยังไง|อย่างไร|ได้ไหม\?|ทำได้ไหม)/i.test(s))return null;
 if(/^(?:สร้าง|ทำ|วาด|ออกแบบ|เจน|generate|create|draw)\s*(?:ภาพ|รูป|image|picture)/i.test(s))return "generate";
 if(/^(?:แก้ไข|แก้|ปรับ|เปลี่ยน|edit|modify)\s*(?:ภาพ|รูป|image|picture)/i.test(s))return "edit";
 return null;
}
/** Explicit form preferences from the Owner's actual request; never infer spend. */
export function imageFormPreferences(text:string){
 const quality=text.match(/(?:คุณภาพ|quality)\s*[:：]?\s*(low|medium|high|xhigh|max|auto)(?![a-z])/i)?.[1]?.toLowerCase()??(/คุณภาพสูง|ความละเอียดสูง/.test(text)?"high":/คุณภาพต่ำ|แบบประหยัด/.test(text)?"low":"");
 const ratio=text.match(/(?:อัตราส่วน|ratio)\s*[:：]?\s*(1:1|4:3|3:4|16:9|9:16|3:2|2:3|4:5|5:4)(?!\d)/i)?.[1]??"";
 const background=/พื้นหลังโปร่งใส|transparent background/i.test(text)?"transparent":/พื้นหลังทึบ|opaque background/i.test(text)?"opaque":"";
 const budgetText=text.match(/(?:วงเงิน|งบ(?:ไม่เกิน)?|budget)\s*[:：]?\s*(\d+)\s*บาท/i)?.[1];
 const n=budgetText?Number(budgetText):20;
 return {quality,ratio,background,budget:Number.isInteger(n)&&n>=1&&n<=100?n:0};
}

export type ImageProductDraft={name:string;code:string;description:string};
/** Only parse fully specified create-from-image commands; free-form requests can be planned by the assistant. */
export function imageProductDraftCommand(text:string):ImageProductDraft|null{
 const m=text.trim().match(/(?:สร้าง|เพิ่ม)สินค้าใหม่(?:จาก(?:ภาพ|รูป)ล่าสุด)?\s*(?:ชื่อ|ชื่อสินค้า)\s*[:：]?\s*[“"]?([^”"\n]+?)[”"]?(?:\s+รหัส\s*[:：]?\s*[“"]?([^”"\s]+)[”"]?)?(?:\s+รายละเอียด\s*[:：]?\s*[“"]?(.+?)[”"]?)?$/i);
 if(!m)return null;const name=m[1].trim().replace(/(?:ให้หน่อย|ด้วย)$/,"").trim(),code=m[2]?.trim()??"",description=m[3]?.trim()??"";
 return name&&name.length<=200&&code.length<=200&&description.length<=4000?{name,code,description}:null;
}
export function newProductFromImage(catalog:Catalog,draft:ImageProductDraft,asset?:CatalogImage,id=crypto.randomUUID()):Product{
 const name=draft.name.trim(),code=draft.code.trim(),description=draft.description.trim();
 if(!name||name.length>200||code.length>200||description.length>4000)throw Error("กรุณาตรวจชื่อ รหัส และรายละเอียดสินค้า");
 const fold=(x:string)=>x.trim().toLocaleLowerCase();
 if(catalog.products.length>=100||catalog.products.some(p=>fold(p.name)===fold(name)||code&&fold(p.code)===fold(code)))throw Error("ชื่อหรือรหัสสินค้าซ้ำ หรือมีสินค้าเต็มจำนวนแล้ว");
 return {id,name,code,description,enabled:false,colors:[],sizes:[],materialIds:[],materialRoles:{},offers:[],images:asset?[asset]:[]};
}

/** A model can propose an image workflow but cannot bill, publish, or choose an unverified product. */
export type OwnerImagePlan={mode:"generate"|"edit"|"use_latest";prompt:string;draft?:ImageProductDraft;target?:string;imageId?:string};
export function validateOwnerImagePlan(raw:unknown,catalog:Catalog):OwnerImagePlan|null{
 if(!raw||typeof raw!=="object")return null;const r=raw as Record<string,unknown>;
 if(!["generate","edit","use_latest"].includes(String(r.mode))||typeof r.prompt!=="string"||r.prompt.length>4000||(r.mode!=="use_latest"&&!r.prompt.trim()))return null;
 let draft:ImageProductDraft|undefined,target:string|undefined;
 if(r.draft!=null){if(!r.draft||typeof r.draft!=="object")return null;const d=r.draft as Record<string,unknown>;if(typeof d.name!=="string"||typeof d.code!=="string"||typeof d.description!=="string")return null;draft={name:d.name,code:d.code,description:d.description};try{newProductFromImage(catalog,draft,undefined,"preview");}catch{return null;}}
 if(r.target!=null){if(typeof r.target!=="string")return null;const q=r.target.trim().toLowerCase(),matches=catalog.products.filter(p=>[p.id,p.code,p.name].some(x=>x&&x.toLowerCase()===q));if(matches.length!==1||(matches[0].images??[]).length>=3)return null;target=matches[0].id;}
 if(draft&&target||r.mode==="use_latest"&&!draft&&!target)return null;
 return {mode:r.mode as OwnerImagePlan["mode"],prompt:r.prompt.trim(),...(draft?{draft}:{}),...(target?{target}:{})};
}
