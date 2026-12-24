import type {Catalog} from "@/lib/business-catalog";

/** Explicit single-field commands only. Resolve exact existing codes server-side;
 * uncertain natural language goes through the usual planner and review.
 * Never infer a price, enable a mode, or change a second field. */
export function directBaseSurchargeCommand(message:string){
 const q=message.trim();
 const m=q.match(/^(?:ช่วย\s*)?(?:ปรับ|เปลี่ยน|แก้ไข)\s*ส่วนเพิ่ม(?:ราคาขาย)?(?:ของ)?\s*วัตถุดิบ\s+([A-Za-z0-9_-]{1,80})\s+(?:ของ|ใน)\s*สินค้า\s+([A-Za-z0-9_-]{1,80})\s+(?:จาก\s*(\d{1,8}(?:\.\d{1,2})?)\s*(?:บาท\s*)?)?เป็น\s*(\d{1,8}(?:\.\d{1,2})?)\s*บาท(?:ต่อชิ้น|\/ชิ้น)?\s*(?:ขอ(?:เสนอ|ดู)ก่อน(?:ยืนยัน|บันทึก)|ก่อนยืนยัน|ค่ะ|ครับ)?$/i);
 return m?{materialCode:m[1],productCode:m[2],expected:m[3],value:m[4]}:null;
}
type Command=NonNullable<ReturnType<typeof directBaseSurchargeCommand>>;
export function resolveBaseSurcharge(catalog:Catalog,cmd:Command){
 const eq=(a:string,b:string)=>a.trim().toLowerCase()===b.toLowerCase();
 const products=catalog.products.filter(p=>eq(p.code,cmd.productCode));
 const materials=catalog.materials.filter(m=>eq(m.code,cmd.materialCode));
 if(products.length!==1||materials.length!==1)throw Error("ไม่พบรหัสสินค้าหรือวัตถุดิบที่ตรงกันเพียงรายการเดียว กรุณาตรวจรหัสก่อนค่ะ");
 const p=products[0],m=materials[0];
 if(!p.basePricing?.enabled)throw Error("สินค้านี้ยังไม่ได้ใช้ราคาฐาน + ส่วนเพิ่ม ไม่เปลี่ยนวิธีคิดราคาให้อัตโนมัติค่ะ");
 if(!p.materialIds.includes(m.id)||p.materialRoles[m.id]!=="primary")throw Error("วัตถุดิบนี้ไม่ได้ผูกเป็นวัตถุดิบหลักของสินค้าที่ระบุค่ะ");
 const before=p.basePricing.surcharges[m.id]??"";
 if(cmd.expected!==undefined&&(before===""||Number(before)!==Number(cmd.expected)))throw Error("ส่วนเพิ่มปัจจุบันคือ "+(before===""?"ยังไม่ระบุ":before+" บาท")+" ซึ่งไม่ตรงกับค่าเดิมที่ระบุ กรุณาตรวจสอบก่อนค่ะ");
 if(before!==""&&Number(before)===Number(cmd.value))return {action:null,reply:"ส่วนเพิ่มราคาขาย "+m.code+" ของ "+p.code+" เป็น "+before+" บาทอยู่แล้วค่ะ ไม่ต้องบันทึกซ้ำ"};
 return {action:{kind:"product",id:p.id,patch:{basePricing:{surcharges:{[m.id]:cmd.value}}}},reply:"เสนอเปลี่ยนส่วนเพิ่มราคาขาย "+m.code+" ของ "+p.code+" จาก "+(before===""?"ยังไม่ระบุ":before+" บาท")+" เป็น "+cmd.value+" บาทต่อชิ้น คงราคาฐาน MOQ ขั้นราคา วัตถุดิบอื่นและราคาสำเร็จเดิมทั้งหมด กรุณาตรวจสอบก่อนยืนยันค่ะ"};
}
