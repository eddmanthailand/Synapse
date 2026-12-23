import type {CustomerCatalog,CustomerProduct} from "@/lib/customer-catalog";
import {wantsWholeWebCatalog} from "./catalog-overview";
export type WebTurn={author:string;body:string;created_at?:string};
const normalized=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[\s\-_/()·]+/g,"").replace(/ออนซ์/g,"oz");
const aliases=(p:CustomerProduct)=>{
 const thai=p.name.replace(/\s*\([^)]*\)/g,"").trim();
 const short=thai.replace(/^กระเป๋า(?:ผ้า)?/,"");
 // Derived names from the actual catalog; more than one match stays ambiguous.
 return [...new Set([p.name,thai,short,...Array.from(p.name.matchAll(/\(([^)]+)\)/g),m=>m[1]),
  ...Array.from(thai.matchAll(/ทรง[^\s(]+/g),m=>m[0]),...(thai.includes("กระเป๋าซิป")?["กระเป๋าซิป","ซิปทรงซอง"]:[])].map(normalized).filter(s=>s.length>=4))];
};
export function mentionedProducts(catalog:CustomerCatalog,text:string){
 const q=normalized(text);
 const codes=catalog.products.filter(p=>{if(!p.code)return false;const code=p.code.normalize("NFKC").replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/[-_\s]+/g,"[-_\\s]*");return new RegExp("(?<![a-z0-9])"+code+"(?![a-z0-9])","i").test(text.normalize("NFKC"));});
 if(codes.length)return codes;
 const matches=catalog.products.flatMap(p=>{
  const found=aliases(p).filter(a=>q.includes(a)).sort((a,b)=>b.length-a.length);
  return found.length?[{p,alias:found[0]}]:[];
 });
 // A shorter name embedded in a specific longer name is not a second item.
 // Unrelated names are ambiguous and must not be collapsed to the longest one.
 return matches.filter(m=>!matches.some(x=>x.p.id!==m.p.id&&x.alias.length>m.alias.length&&x.alias.includes(m.alias))).map(m=>m.p);
}
const hasUnknownCode=(s:string)=>/\b[A-Z]{2,12}-\d{2,}\b/i.test(s);
const continuation=(s:string)=>/แบบ(?:เดิม|นี้|ที่คุย)|รุ่น(?:เดิม|นี้)|อัน(?:เดิม|นี้)|ตัว(?:เดิม|นี้)|ไซ[ซ์ส์]|size|ขนาด|สี|วัสดุ|ผ้า|หูจับ|สายสะพาย|ราคา|คิดเท่า|ขั้นต่ำ|MOQ|จำนวน|\d+\s*(?:ใบ|ตัว|ชิ้น|หน่วย|ชุด|อัน)|สกรีน|ปัก|โลโก้|ส่งของ|จัดส่ง|ได้ไหม|ได้มั้ย/i.test(s);
/** Only customer-authored selection evidence can establish focus. A catalog list,
 * ambiguous comparison or explicit switch stops inheritance from a previous product. */
export function conversationFocus(catalog:CustomerCatalog,body:string,history:WebTurn[]){
 const current=mentionedProducts(catalog,body);
 if(current.length===1){
  const product=current[0],previous=history.filter(m=>m.author==="customer").map(m=>m.body).filter((x,i,a)=>i!==a.length-1||x!==body).slice(-8);
  const chain=[body];
  for(let i=previous.length-1;i>=0;i--){
   const text=previous[i],matches=mentionedProducts(catalog,text);
   if(matches.length>1||wantsWholeWebCatalog(text,catalog)||hasUnknownCode(text)&&!matches.length||/เปลี่ยนเรื่อง|เปลี่ยนแบบ|สินค้าอื่น|รุ่นอื่น|แบบอื่น/.test(text))break;
   if(matches.length===1){
    if(matches[0].id===product.id)return {product,customerTurns:[text,...chain]};
    break;
   }
   if(!continuation(text))break;
   chain.unshift(text);
  }
  return {product,customerTurns:[body]};
 }
 if(current.length>1||hasUnknownCode(body)||wantsWholeWebCatalog(body,catalog)||!continuation(body)||/เปลี่ยนเรื่อง|เปลี่ยนแบบ|สินค้าอื่น|รุ่นอื่น|แบบอื่น/.test(body))return null;
 const recent=history.filter(m=>m.author==="customer").map(m=>m.body).filter((x,i,a)=>i!==a.length-1||x!==body).slice(-8);
 const chain=[body];
 for(let i=recent.length-1;i>=0;i--){
  const text=recent[i],matches=mentionedProducts(catalog,text);
  if(matches.length>1||wantsWholeWebCatalog(text,catalog)||hasUnknownCode(text)&&!matches.length||/เปลี่ยนเรื่อง|เปลี่ยนแบบ|สินค้าอื่น|รุ่นอื่น|แบบอื่น/.test(text))return null;
  if(!matches.length&&!continuation(text))return null;
  chain.unshift(text);
  if(matches.length===1)return {product:matches[0],customerTurns:chain};
 }
 return null;
}
/** Include a compact focused record rather than hoping rich details survive
 * the general 6.8 KB selection budget. No prices, private data or image paths. */
export function focusedPublicRecord(product:CustomerProduct|null,budget=3000){
 if(!product)return null;
 const result={id:product.id,code:product.code,name:product.name,description:product.description.slice(0,350),
  sizeCount:product.sizes.length,materialCount:product.materials.length,decorationCount:product.decorations.length,
  sizes:[] as string[],materials:[] as {label:string;role:string;colors:string[]}[],decorations:[] as {name:string;specs:string[]}[]};
 const push=<T>(list:T[],value:T)=>{list.push(value);if(Buffer.byteLength(JSON.stringify(result),"utf8")>budget)list.pop();};
 for(const s of product.sizes)push(result.sizes,s.label.slice(0,100));
 for(const m of product.materials)push(result.materials,{label:m.label.slice(0,100),role:m.role,colors:m.colors.slice(0,12).map(c=>c.name.slice(0,60))});
 for(const d of product.decorations)push(result.decorations,{name:d.name.slice(0,100),specs:d.specs.slice(0,4).map(s=>s.label.slice(0,100))});
 return result;
}

/** Avoid duplicating large catalog details when there is a focused product. */
export function compactWebContext(json:string,product:CustomerProduct|null,comparison:CustomerProduct[]=[]){
 const selected=product?[product]:comparison;
 if(!selected.length)return JSON.parse(json);
 const data=JSON.parse(json);
 const materials=new Set(selected.flatMap(p=>p.materials.map(m=>m.label))),decorations=new Set(selected.flatMap(p=>p.decorations.map(d=>d.name)));
 return {...data,products:[],productIndex:[],materialLibrary:(data.materialLibrary??[]).filter((m:{name:string})=>materials.has(m.name)).slice(0,4),
  decorationLibrary:(data.decorationLibrary??[]).filter((d:{name:string})=>decorations.has(d.name)).slice(0,4)};
}
