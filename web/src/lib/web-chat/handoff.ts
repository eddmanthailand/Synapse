import type {CustomerProduct} from "@/lib/customer-catalog";
export const webHandoffPolicy=`กติกา Web Chat มี 3 ผลลัพธ์: (1) answer: ตอบข้อเท็จจริงที่มีจากร้านและข้อมูลทั่วไป (2) clarify: หากขาดไซซ์ สี วัสดุ จำนวน หรือรายละเอียด ให้ถามลูกค้าเฉพาะสิ่งที่ขาด ไม่ถามซ้ำ; แม้ไม่ทราบความยาวหูจับหรือช่องเปิด ให้ตอบข้อมูลที่รู้พร้อมบอกว่าส่วนที่เหลือยังไม่ยืนยัน (3) handoff: เฉพาะลูกค้าขอคุยกับคน ขอใบเสนอราคาจริง/อนุมัติราคา งานนอกกติกา ต้องยืนยันคำมั่นเรื่องการผลิต/สต็อก/วันส่งที่ไม่มีข้อมูล หรือร้องเรียน/คืนเงิน. อย่าส่งต่อเพียงเพราะไม่ทราบข้อมูลบางส่วนหรืออยากถามเพิ่ม. การคำนวณราคาทำที่เซิร์ฟเวอร์เท่านั้น ห้ามสร้างตัวเลขราคาเอง. หาก handoff=true ให้เพิ่ม handoffReason เป็น custom_requirement, unverified_commitment, complaint หรือ human_requested; มิฉะนั้นใช้ null. ถ้าสามารถตอบข้อมูลที่มีได้ ให้ทำก่อนเสมอ.`;
/** A model's handoff recommendation is not itself authorization to pause the room.
 * Human requests and explicit final quotes are routed before the model. */
export function approvedModelHandoff(text:string,reason:unknown){
 if(reason==="complaint")return /ขอร้องเรียน|ต้องการร้องเรียน|ขอคืนเงิน|ต้องการคืนเงิน|ขอคืนสินค้า|ต้องการคืนสินค้า|สินค้าเสียหาย|ได้รับ.*ผิดแบบ|ได้รับ.*ผิดจำนวน|ไม่ได้รับสินค้า|ขอเคลม/i.test(text);
 if(reason==="custom_requirement")return /(?:รับทำ|ผลิตได้ไหม|ทำได้ไหม|ประเมิน|ยืนยัน|ขอทำ|สั่งทำ).*(?:นอกแบบ|แบบพิเศษ|เฉพาะ|ปรับ|ขนาดอื่น|แบบของตัวเอง|โลโก้|ปัก|สกรีน)|(?:ขนาดอื่น|นอกแบบ|แบบพิเศษ|แบบของตัวเอง).*(?:ผลิต|ทำได้|ประเมิน|ยืนยัน)/i.test(text);
 if(reason==="unverified_commitment")return /(?:ยืนยัน|รับรอง|รับประกัน|ทันไหม|ได้ทัน|ส่งทัน|พร้อมส่ง|สต็อกจริง|มีสต็อก)/i.test(text);
 return false;
}
const exactSize=(body:string,product:CustomerProduct)=>{
 const match=product.sizes.filter(s=>{
  const short=s.label.split("·")[0].trim().split("(")[0].trim();
  const escaped=short.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  return !!short&&new RegExp("(?:ไซ[ซ์ส์]+|size|ขนาด)\\s*[:：]?\\s*"+escaped+"(?![A-Za-z0-9])","i").test(body);
 });
 return match.length===1?match[0]:null;
};
/** Direct factual lookup when a customer already identified one published product.
 * Compare dimensions; do not guarantee actual internal usable space or fit. */
export function focusedSpecReply(body:string,product:CustomerProduct|null){
 if(!product||!/หูจับ|สายสะพาย|(?:ใส่|สำหรับ).*A4|(?:มี|เลือก).*ไซ[ซ์ส์]|(?:มี|เลือก).*วัสดุ|(?:มี|เลือก).*สี/i.test(body))return null;
 if(/ราคา|เท่าไหร่|ขั้นต่ำ|ใบเสนอราคา|ขอคุย|ร้องเรียน|รับประกัน|ยืนยัน|ทันไหม|เปลี่ยนแบบ|ปรับขนาด|สต็อก|จัดส่ง|กำหนดส่ง|ทำตามแบบ|นอกแบบ/i.test(body))return null;
 const rows=[product.name+" ค่ะ"];
 const size=exactSize(body,product);
 if(/A4/i.test(body)){
  if(size){rows.push("ไซซ์ "+size.label+" ตามที่ระบุในแค็ตตาล็อก");
   const dim=size.label.match(/(\d+(?:\.\d+)?)\s*[×xX]\s*(\d+(?:\.\d+)?)\s*(?:ซม\.?|cm)/i);
   if(dim){const sides=[Number(dim[1]),Number(dim[2])].sort((a,b)=>a-b);rows.push(sides[0]>=21&&sides[1]>=29.7?"ขนาดที่ระบุใหญ่กว่าเอกสาร A4 (21 × 29.7 ซม.) แต่ยังต้องเผื่อช่องเปิดและตะเข็บ จึงไม่รับรองว่าใส่ได้จนกว่าจะตรวจแบบจริงค่ะ":"ขนาดที่ระบุเล็กกว่า A4 อย่างน้อยหนึ่งด้าน จึงยังไม่เหมาะถ้าต้องใส่แบบไม่พับค่ะ");}
   else rows.push("ยังไม่มีข้อมูลมิติที่ใช้ยืนยันการใส่ A4 ได้ค่ะ");
  }else rows.push("มีขนาด "+product.sizes.map(s=>s.label).join(", ")+" สนใจไซซ์ไหนสำหรับใส่ A4 คะ");
 }else if(/ไซ[ซ์ส์]|ขนาด|size/i.test(body))rows.push("ไซซ์ที่มี: "+(product.sizes.map(s=>s.label).join(", ")||"ยังไม่กำหนด"));
 if(/หูจับ|สายสะพาย/.test(body))rows.push(/หูจับ|สายสะพาย/.test(product.description)?"รายละเอียดแบบที่ร้านระบุ: "+product.description.slice(0,300):"ยังไม่ได้ระบุลักษณะหูจับหรือสายสะพายในแค็ตตาล็อกค่ะ");
 if(/วัสดุ|วัตถุดิบ|สี/.test(body)){const main=product.materials.filter(m=>m.role==="primary");const colors=[...new Set(main.flatMap(m=>m.colors.map(c=>c.name)))];rows.push("วัสดุหลัก: "+(main.map(m=>m.label).join(", ")||"ยังไม่ระบุ")+"; สีที่เลือกได้: "+(colors.join(", ")||"ยังไม่ระบุ"));}
 return rows.length>1?rows.join("\n").slice(0,1600):null;
}
