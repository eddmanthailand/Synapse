"use client";
import {demoCatalog,type Catalog} from "@/lib/business-catalog";
import {uploadCatalogImage} from "@/lib/catalog-media-client";
/** Same synthetic demo source used by manual and assistant; no existing data replacement. */
export async function prepareDemoCatalog():Promise<Catalog>{
 const demo=structuredClone(demoCatalog),source=await fetch("/examples/toongdee/images.json");if(!source.ok)throw Error("ไม่พบรูปตัวอย่าง");const images:Record<string,string>=await source.json();
 for(const item of [...demo.products,...demo.materials]){
  if(typeof images[item.id]!=="string")throw Error("ไม่พบรูปตัวอย่าง");
  const bytes=Uint8Array.from(atob(images[item.id]),c=>c.charCodeAt(0));item.images=[await uploadCatalogImage(new File([bytes],item.id+".webp",{type:"image/webp"}))];
 }
 return demo;
}
