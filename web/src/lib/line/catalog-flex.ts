import type {CustomerCatalog,CustomerProduct} from "@/lib/customer-catalog";
import {testCatalogOrigin,testCatalogUrl,publicCatalogImageUrl} from "@/lib/catalog/public-url";

type CatalogQuickReply={items:{type:"action";action:{type:"uri";label:string;uri:string}}[]};
export type LineFlexMessage={type:"flex";altText:string;contents:Record<string,unknown>;quickReply?:CatalogQuickReply};
export type LineTextMessage={type:"text";text:string};
export type LineOutboundMessage=LineFlexMessage|LineTextMessage;
export type CatalogIntentHint={mode?:unknown;productIds?:unknown};
const compact=(value:string,max=100)=>Array.from(value.trim()).slice(0,max).join("");
const normalized=(value:string)=>value.normalize("NFKC").toLowerCase().replace(/[\s\-_/()]+/g,"");
const primaryColor="#3D7650";
export const maximumProductCards=3;
export function wantsCatalog(text:string){
 return /รูป(?!แบบ)|ภาพ(?!รวม)|แค[็ตต]+ต?าล็อก|แคตตาลอก|แคตตาล็อก|catalog|สินค้า(?:อะไร|แบบไหน|ทั้งหมด)|แบบไหนบ้าง|มี.*แบบไหน|แบบกระเป๋า|สินค้า.*บ้าง|photo|picture|product|ขอดู|อยากดู|สนใจ.*(?:สินค้า|กระเป๋า)|ดูตัวอย่าง/i.test(text);
}
export function explicitlyAllProducts(requested:string){
 const normalizedText=normalized(requested).replace(/(?:ครับ|ค่ะ|คะ|หน่อย|ได้ไหม|มั้ย|ไหม|นะครับ|นะคะ)+$/g,"");
 return /ทั้งหมด|ทุก(?:ตัว|แบบ|สินค้า|รายการ)|allproducts|entirecatalog|fullcatalog|wholecatalog/i.test(normalizedText)||
 /^(?:ขอ)?(?:ดู|แนะนำ)?(?:มี)?(?:สินค้า|กระเป๋า(?:ผ้า)?|รายการสินค้า)(?:อะไรบ้าง|แบบไหนบ้าง|แบบไหน|บ้าง|อะไร)?$/.test(normalizedText)||/^มีอะไรบ้าง$/.test(normalizedText)||
 /^(?:ขอ)?(?:ดู|เปิด)?(?:แค็ตตาล็อก|แคตตาล็อก|catalog)$/.test(normalizedText);
}
function productAliases(product:CustomerProduct){
 const words=Array.from(product.name.matchAll(/\(([^)]+)\)/g),m=>m[1]);
 const thai=product.name.replace(/\s*\([^)]*\)/g,"").trim();
 const names=[product.code,product.name,thai,...words,thai.replace(/^กระเป๋า(?:ผ้า)?/,"")];
 return [...new Set(names.map(normalized).filter(a=>a.length>=4))];
}
/** A product code or full distinctive name takes precedence over heuristic/model routing.
 * Model suggestions can only select already-published product IDs, never create content or URLs. */
export function selectCatalogProducts(catalog:CustomerCatalog,requested:string,hint?:CatalogIntentHint):CustomerProduct[]{
 const all=catalog.products.filter(p=>!!p.name);
 if(explicitlyAllProducts(requested))return [];
 const query=normalized(requested);
 const matches=all.map(p=>({p,score:Math.max(0,...productAliases(p).filter(a=>query.includes(a)).map(a=>a.length)),
   code:!!p.code&&query.includes(normalized(p.code))})).filter(m=>m.score>0||m.code);
 const named=matches.filter(m=>m.code);
 if(named.length)return named.map(m=>m.p).slice(0,maximumProductCards);
 const sorted=matches.sort((a,b)=>b.score-a.score);
 // Long unique names identify one item; a category question may include more than one matched product.
 const isCategory=/บ้าง|ประเภท|ทรงอะไร|รุ่นไหน|ตัวไหน|แบบไหน|แนะนำ|ตัวอย่าง|หลายแบบ/.test(requested);
 if(sorted.length&&!isCategory&&(!sorted[1]||sorted[0].score>sorted[1].score))return [sorted[0].p];
 if(hint?.mode==="products"&&Array.isArray(hint.productIds)){
  const ids=[...new Set(hint.productIds.filter((id):id is string=>typeof id==="string"))];
  const products=ids.map(id=>all.find(p=>p.id===id)).filter((p):p is CustomerProduct=>!!p);
  if(products.length)return products.slice(0,maximumProductCards);
 }
 if(sorted.length)return sorted.map(m=>m.p).slice(0,maximumProductCards);
 // Never fall back to an entire carousel if the customer is asking broadly or is unclear.
 return [];
}
function catalogOverview(catalog:CustomerCatalog):LineFlexMessage{
 const count=catalog.products.filter(p=>p.name).length;
 return {
  type:"flex",altText:compact(catalog.name+" · แค็ตตาล็อก "+count+" แบบ",300),
  contents:{type:"bubble",size:"kilo",
   body:{type:"box",layout:"vertical",spacing:"sm",contents:[
    {type:"text",text:compact(catalog.name,60),size:"xs",color:"#4F7A5D",weight:"bold",wrap:true,maxLines:1},
    {type:"text",text:"แค็ตตาล็อกสินค้า",size:"lg",weight:"bold",color:"#244A35",wrap:true},
    {type:"text",text:count+" แบบให้เลือก",size:"md",color:"#34533D",wrap:true},
    {type:"text",text:"ดูรูปและเลือกสเปกที่สนใจได้ในแค็ตตาล็อก",size:"sm",color:"#596C60",wrap:true,maxLines:2}
   ]},footer:{type:"box",layout:"vertical",contents:[
    {type:"button",style:"primary",color:primaryColor,height:"sm",action:{type:"uri",label:"ดูสินค้าทั้งหมด",uri:testCatalogUrl}}
   ]}
  }
 };
}
export function buildCatalogFlex(catalog:CustomerCatalog,legacyReady:Set<string>,requested="",hint?:CatalogIntentHint):LineFlexMessage|null{
 const all=catalog.products.filter(p=>!!p.name);if(!all.length)return null;
 const selected=selectCatalogProducts(catalog,requested,hint);
 if(!selected.length)return catalogOverview(catalog);
 const bubbles=selected.map(p=>{
  const img=p.images.find(i=>i.lineReady||legacyReady.has(i.id));
  const page=testCatalogUrl+"?product="+encodeURIComponent(p.id);
  const hero=img?{hero:{type:"image",url:testCatalogOrigin+publicCatalogImageUrl(img.id,"jpeg"),size:"full",aspectRatio:"3:2",aspectMode:"fit",backgroundColor:"#FFFFFF",action:{type:"uri",label:"ดูสินค้า",uri:page}}}:{};
  return {type:"bubble",size:"kilo",...hero,
   body:{type:"box",layout:"vertical",spacing:"sm",contents:[
    {type:"text",text:compact(p.name,80),size:"md",weight:"bold",color:"#244A35",wrap:true,maxLines:2},
    ...(p.description.trim()?[{type:"text",text:compact(p.description,80),size:"sm",color:"#596C60",wrap:true,maxLines:2}]:[])
   ]},
   footer:{type:"box",layout:"vertical",contents:[
    {type:"button",style:"primary",color:primaryColor,height:"sm",action:{type:"uri",label:"ดูรายละเอียด",uri:page}}
   ]}
  };
 });
 return {
  type:"flex",altText:compact(catalog.name+" · "+selected.map(p=>p.name).join(", "),300),
  contents:bubbles.length===1?bubbles[0]:{type:"carousel",contents:bubbles},
  ...(isCategoryRequest(requested)||bubbles.length>1?{quickReply:{items:[{type:"action",action:{type:"uri",label:"ดูสินค้าทั้งหมด",uri:testCatalogUrl}}]}}:{})
 };
}
function isCategoryRequest(text:string){return /บ้าง|ประเภท|รุ่นไหน|ตัวไหน|แบบไหน|แนะนำ|ตัวอย่าง/.test(text);}
export function catalogFlexIntro(message:LineFlexMessage){
 const overview=JSON.stringify(message.contents).includes('"label":"ดูสินค้าทั้งหมด"');
 if(overview)return "ดูรูปและรายละเอียดสินค้าทั้งหมดได้จากแค็ตตาล็อกของร้านเลยค่ะ";
 return message.contents.type==="carousel"?"ตัวอย่างสินค้าที่ตรงกับความสนใจค่ะ กดดูรายละเอียดแต่ละแบบได้เลย":"สินค้าที่สอบถามอยู่ในรายการนี้ค่ะ กดดูรายละเอียดและเลือกสเปกได้เลยนะคะ";
}
