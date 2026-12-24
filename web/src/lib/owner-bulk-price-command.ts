/** Narrow explicit bulk commands use the same checked proposal/CAS as AI-generated actions.
 * No guesses for specific SKUs, mixed percentages, exclusions before the percentage, or cost changes. */
export function directBulkPriceCommand(text:string){
 const q=text.trim().replace(/^(?:ช่วย|กรุณา|ขอ)\s*/,"");
 if(!/^(?:ปรับ|เพิ่ม|ขึ้น|ลด)\s*ราคา(?:ขาย|อ้างอิง)?/.test(q)||/^(?:ปรับ|เพิ่ม|ขึ้น|ลด)\s*ราคาต้นทุน/.test(q))return null;
 const matches=[...q.matchAll(/([+-]?\d{1,3}(?:\.\d{1,2})?)\s*(?:%|เปอร์เซ็นต์)/g)];if(matches.length!==1)return null;
 const m=matches[0];let head=q.slice(0,m.index!),tail=q.slice(m.index!+m[0].length);
 const one=/เฉพาะราคาฐาน(?:s*คงส่วนเพิ่มเดิม)?/g,both=/ทั้งราคาฐานและส่วนเพิ่ม(?:ของสินค้า)?/g;
 const only=[...q.matchAll(one)].length>0,all=[...q.matchAll(both)].length>0;
 if(only&&all)return null;
 head=head.replace(one,"").replace(both,"");tail=tail.replace(one,"").replace(both,"");
 const baseMode=only?"base_only":all?"base_and_surcharge":undefined;
 if(/ยกเว้น|ไม่รวม|บางรายการ|เฉพาะ|ต้นทุน|ราคาเท่ากับ|ราคาเป็น/.test(head)||/ยกเว้น|เฉพาะ|ไม่เปลี่ยนบาง|เว้นรหัส/.test(tail))return null;
 const group:Record<string,"all">={};
 if(/สินค้า\s*(?:ทุก(?:รายการ|ตัว|ชนิด)|ทั้งหมด)|ราคาขาย\s*ทุก(?:รายการ|สินค้า)/.test(head))group.products="all";
 if(/วัตถุดิบ\s*(?:ทุก(?:รายการ|ตัว|ชนิด)|ทั้งหมด)/.test(head))group.materials="all";
 if(/(?:งาน)?ตกแต่ง\s*(?:ทุก(?:รายการ|ตัว|ชนิด)|ทั้งหมด)/.test(head))group.decorations="all";
 if(baseMode&&!group.products)return null;
 if(!Object.keys(group).length||/สมมติ|ถ้า|หาก|หรือ|ต้องการทราบ|ควรไหม/.test(tail))return null;
 // A mention of excluded categories must account for the complete exclusion clause.
 const exclusion=tail.match(/ไม่รวม\s*([^.!?\n]+?)(?=\s*(?:ห้าม|ไม่ต้อง|ก่อน|แสดง|ขอ|ให้แสดง|$))/);
 if(tail.includes("ไม่รวม")){if(!exclusion)return null;let words=exclusion[1].trim();if(group.products&&/สินค้า/.test(words)||group.materials&&/วัตถุดิบ/.test(words)||group.decorations&&/ตกแต่ง/.test(words))return null;words=words.replace(/วัตถุดิบ|งานตกแต่ง|ตกแต่ง|ต้นทุนภายใน|ต้นทุน|สินค้า|และ|\s|,|\//g,"");if(words)return null;}
 const up=/เพิ่ม|ขึ้น|บวก|อีก\s*$/.test(head),down=/ลด|ลง/.test(head);
 if(up&&down)return null;
 let percent=m[1];if(down){if(percent.startsWith("+"))return null;percent="-"+percent.replace(/^-/,"");}else if(up){if(percent.startsWith("-"))return null;percent=percent.replace(/^\+/,"");}else if(!/^[+-]/.test(percent))return null;
 return {kind:"bulk_selling_price",patch:{...group,percent,...(baseMode?{baseMode}:{})}};
}