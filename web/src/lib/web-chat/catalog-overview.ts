import type {CustomerCatalog} from "@/lib/customer-catalog";

/** An exact unfiltered product-list request, not quote, comparison or recommendation. */
export function wantsWholeWebCatalog(text:string,catalog?:CustomerCatalog){
 const q=text.normalize("NFKC").replace(/^\[ทดสอบ localhost\]\s*/i,"").replace(/\s+/g,"").replace(/[?？]+$/g,"").replace(/(?:นะคะ|นะครับ|ครับ|ค่ะ|คะ|หน่อย|ได้ไหม|มั้ย|ไหม)+$/g,"");
 if(/กระเป๋า/.test(q)&&catalog&&!catalog.products.every(p=>p.name.includes("กระเป๋า")))return false;
 return /^(?:ขอ(?:ดู|ทราบ)?|ดู)?(?:รายการสินค้า|สินค้า|แค็ตตาล็อก|แคตตาล็อก)(?:ทั้งหมด|ทุกแบบ|ทุกตัว|อะไรบ้าง|แบบไหนบ้าง|มีอะไรบ้าง|บ้าง)?$/.test(q)
  || /^(?:ร้านนี้|ทางร้าน|ร้านคุณ)?(?:มี|รับผลิต|ผลิต|รับทำ|ทำ|ขาย)(?:สินค้า|ผลิตภัณฑ์|กระเป๋าผ้า|กระเป๋า)?(?:อะไร|แบบไหน|กี่แบบ)(?:ได้)?บ้าง$/.test(q)
  || /^(?:ร้านนี้|ทางร้าน|ร้านคุณ)?(?:มี|รับผลิต|ผลิต|รับทำ|ทำ|ขาย)(?:สินค้า|ผลิตภัณฑ์|กระเป๋าผ้า|กระเป๋า)?กี่แบบ$/.test(q);
}

/** Use the public projection, never an incomplete model-generated selection.
 * Bound text for large catalogs without claiming the subset is complete. */
export function webCatalogOverview(catalog:CustomerCatalog){
 const products=catalog.products.filter(p=>p.name.trim());
 if(!products.length)return "ตอนนี้ยังไม่มีสินค้าในแค็ตตาล็อกค่ะ สามารถสอบถามรายละเอียดกับร้านได้เลย";
 const header="ตอนนี้ในแค็ตตาล็อกของร้านมี "+products.length+" แบบค่ะ";
 const shown:string[]=[];
 for(const p of products){
  const row=(shown.length+1)+". "+p.name.trim().replace(/\s+/g," ");
  if((header+"\n"+[...shown,row].join("\n")).length>1500)break;
  shown.push(row);
 }
 const end=shown.length<products.length?"\nดูรายการทั้งหมดได้จากแค็ตตาล็อกด้านหลังแชทค่ะ":"\nสนใจแบบไหนสอบถามรายละเอียดต่อได้เลยค่ะ";
 return header+"\n"+shown.join("\n")+end;
}
