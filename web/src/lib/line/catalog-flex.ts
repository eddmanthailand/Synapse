import type {CustomerCatalog} from "@/lib/customer-catalog";
import {testCatalogOrigin,testCatalogUrl,publicCatalogImageUrl} from "@/lib/catalog/public-url";
export type LineFlexMessage={type:"flex";altText:string;contents:Record<string,unknown>};
export type LineTextMessage={type:"text";text:string};
export type LineOutboundMessage=LineFlexMessage|LineTextMessage;
export function wantsCatalog(text:string){return /รูป|ภาพ|แค[็ตต]+ต?าล็อก|แคตตาลอก|แคตตาล็อก|catalog|สินค้า(?:อะไร|แบบไหน|ทั้งหมด)|แบบไหนบ้าง|มี.*แบบไหน|แบบกระเป๋า|สินค้า.*บ้าง|photo|picture|product/i.test(text);}
const text=(value:string,max=130)=>Array.from(value.trim()).slice(0,max).join("");
export function buildCatalogFlex(catalog:CustomerCatalog,legacyReady:Set<string>,requested=""):LineFlexMessage|null{
 const all=catalog.products.filter(p=>!!p.name);
 if(!all.length)return null;
 // Deterministic selection, never trust model-generated product IDs, image URLs, or arbitrary actions.
 const lower=requested.toLowerCase();
 const exact=all.filter(p=>p.name&&lower.includes(p.name.toLowerCase()));
 const selected=(exact.length?exact:all).slice(0,10);
 const bubbles=selected.map(p=>{
  const img=p.images.find(i=>i.lineReady||legacyReady.has(i.id));
  const page=testCatalogUrl+"?product="+encodeURIComponent(p.id);
  const sizes=p.sizes.map(i=>i.label).filter(Boolean);
  const materials=[...new Set(p.materials.filter(m=>m.role==="primary").map(m=>m.familyName))];
  const hero=img?{hero:{type:"image",url:testCatalogOrigin+publicCatalogImageUrl(img.id,"jpeg"),size:"full",aspectRatio:"1:1",aspectMode:"cover",action:{type:"uri",label:"ดูสินค้า",uri:page}}}:{};
  return {type:"bubble",size:"mega",...hero,
   body:{type:"box",layout:"vertical",spacing:"sm",contents:[
    {type:"text",text:text(catalog.name,60),size:"xs",color:"#4F7A5D",weight:"bold",wrap:true},
    {type:"text",text:text(p.name,100),size:"lg",weight:"bold",color:"#244A35",wrap:true},
    ...(p.description.trim()?[{type:"text",text:text(p.description,140),size:"sm",color:"#596C60",wrap:true}]:[]),
    {type:"separator",margin:"md"},
    ...(sizes.length?[{type:"text",text:"ไซซ์ · "+text(sizes.join(" / "),120),size:"sm",color:"#34533D",wrap:true,margin:"md"}]:[]),
    ...(materials.length?[{type:"text",text:"วัสดุ · "+text(materials.join(" · "),100),size:"sm",color:"#34533D",wrap:true}]:[]),
    {type:"text",text:"ผลิตตามสั่ง · ขอประเมินราคา",size:"xs",color:"#607868",wrap:true}
   ]},
   footer:{type:"box",layout:"vertical",spacing:"sm",contents:[
    {type:"button",style:"primary",color:"#3D7650",height:"sm",action:{type:"uri",label:"ดูรูปและเลือกสเปก",uri:page}},
    {type:"button",style:"link",color:"#3D7650",height:"sm",action:{type:"uri",label:"ดูแค็ตตาล็อกทั้งหมด",uri:testCatalogUrl}}
   ]}
  };
 });
 return {type:"flex",altText:text(catalog.name+" · ตัวอย่างสินค้า "+selected.length+" แบบ | เปิดดูรูปและสเปก",300),contents:bubbles.length===1?bubbles[0]:{type:"carousel",contents:bubbles}};
}
