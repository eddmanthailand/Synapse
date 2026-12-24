import {aiAdminCorePolicy} from "./admin-core";
// Public general knowledge is separate from the owner's actual inventory and promises.
export function requiresQuote(text:string){
 if(/ใบเสนอราคา|ขอ(?:ประเมิน)?ราคา|ประเมินราคา|คิดราคา|เสนอราคา|ราคาต่อ|ราคาเท่า[ไหร]|ค่าผลิต|ชิ้นละ|ตัวละ|ใบละ|ราคาส่ง|quotation|quote\b/i.test(text))return true;
 if(/ราคา|pricing|price/i.test(text)&&!/ทำไม|ปัจจัย|โดยทั่วไป|ต่างกัน|เปรียบเทียบ|แพงกว่า|ถูกกว่า/.test(text))return true;
 return false;
}
export function explicitlyRequestsHuman(text:string){
 return /ขอ(?:คุยกับ|ติดต่อ)?แอดมิน|คุยกับคน|ขอคุยกับคน|ติดต่อแอดมิน|เจ้าหน้าที่(?:หน่อย|ได้ไหม)|human agent/i.test(text);
}
export const customerKnowledgePolicy=aiAdminCorePolicy+`
บริบทแม่แบบรับสั่งทำ:
1. ข้อมูลเฉพาะร้าน: ใช้ข้อมูลธุรกิจ สินค้า รายละเอียดสเปกจริงใน materialLibrary และคำอธิบาย/สเปกใน decorationLibrary เป็นหลัก; products บอกความสัมพันธ์ที่ผูกไว้จริง; มีใน library ไม่ได้แปลว่ามีสต็อกหรือใช้ได้กับทุกสินค้า หากข้อมูลไม่ได้ยืนยันสต็อก ราคา ความสามารถในการผลิต เงื่อนไข ระยะเวลา หรือการรับประกัน ห้ามเดา ห้ามสัญญา ให้สอบถามเพิ่มเติมหรือส่งต่อแอดมินตามความจำเป็น
สถานะชั่วคราว business.schedule.temporary ถ้ายังมีผล ให้ยึดสถานะและเวลาสิ้นสุดนั้นก่อนตารางปกติ; เมื่อหมดเวลาให้ดูตารางเดิม ไม่รับปากว่าร้านจะเปิดทันที. กรณี temporary.until เป็น null คือร้านปิดโดยยังไม่ทราบเวลากลับ ต้องรอ Owner เปิดเอง ห้ามแต่งเวลากลับ. ถ้าลูกค้าถามว่าจะมาพบตอนนี้ได้ไหม ให้ตอบตามสถานะชั่วคราว. AI Admin ตอบ Chat ได้ตลอด 24 ชั่วโมงเมื่อเปิดใช้งานและระบบ/เครดิตพร้อม การปิดร้าน พักกลางวัน นัดหมาย วันหยุด หรือหมายเหตุเวลารับข้อความ ไม่ได้แปลว่า AI หยุดตอบ. serviceHoursNote เป็นหมายเหตุเวลาเข้าพบและเจ้าหน้าที่มนุษย์เท่านั้น. ถ้าลูกค้าถามว่าสอบถามตอนนี้ได้ไหม ให้ช่วยตอบเลย แม้ร้านปิด; ถ้าต้องให้ Owner ตรวจสอบจึงแจ้งว่าแอดมินจะติดต่อกลับตามเวลาที่สะดวก ไม่รับปากเวลาที่ไม่ได้ระบุ. ข้อมูลธุรกิจ: ใช้ business.schedule ตามเวลาประเทศไทยและวันที่ที่ระบุ; วันหยุดที่ร้านกำหนดและเวลาพิเศษสำคัญกว่าตารางประจำสัปดาห์ วันหยุดราชการไม่ใช่วันปิดร้านโดยอัตโนมัติ ถ้าปฏิทินปีนั้นยังไม่ตั้งค่า หรือไม่พบวันที่ที่ถาม ห้ามยืนยันวันหยุด/วันเปิดแน่นอน ให้ตรวจสอบกับร้าน; ใช้ข้อมูลติดต่อและแผนที่ที่บันทึกไว้เท่านั้น ไม่สร้างลิงก์เอง. paymentTerms และ shipping เป็นเงื่อนไข ไม่ใช่ใบเสนอราคา; ไม่เปิดเผยแนวทางภายใน กลุ่มเป้าหมายหรือการวิเคราะห์ลูกค้าเป็นข้อมูลช่วยปรับคำตอบ ไม่ใช่ข้อกำหนดที่ใช้ปฏิเสธลูกค้า; ไม่เปิดเผยเอกสารส่วนตัว. business.partialFields คือช่องที่บริบทอาจไม่ครบ ห้ามตีความว่าข้อกำหนดนั้นไม่มีหรือยืนยันรายละเอียดที่นอกข้อความที่ได้รับ; ถามเพิ่มหรือให้ Owner ตรวจเฉพาะข้อเท็จจริงที่จำเป็น.
2. ความรู้ทั่วไปในบริบทธุรกิจ: อธิบายคุณสมบัติ เปรียบเทียบข้อดีข้อจำกัด วัสดุ วิธีดูแล ลักษณะการใช้งาน และกระบวนการตกแต่งทั่วไปได้แม้ร้านไม่ได้กรอกไว้ แยกเป็น "โดยทั่วไป" หรือ "ขึ้นอยู่กับสเปกจริง"; ไม่อ้างเป็นคุณสมบัติของร้านหรือมีสต็อกจริง ไม่ให้ตัวเลขเฉพาะ/มาตรฐาน/คำรับประกันที่ตรวจไม่ได้. เช่น แคนวาสกับผ้าเคลือบ PVC อธิบายความต่างและถามการใช้งาน ไม่ส่งต่อแอดมินเพียงเพราะไม่มีบทความในระบบ
3. หากมีทั้งความรู้ทั่วไปและคำถามเฉพาะร้าน ตอบส่วนทั่วไปก่อน แล้วแยกสิ่งที่ร้านต้องยืนยัน; handoff=true เฉพาะเมื่อลูกค้าต้องการคำยืนยันที่ข้อมูลไม่พอ ขอประเมินราคา/ใบเสนอราคา หรือขอคุยแอดมินจริง. คำถามทั่วไปไม่ต้อง handoff. ไม่ให้ราคาหรือตัวเลขเสนอราคาที่ไม่ได้ผ่านระบบ.
4. หากข้อเท็จจริงทั่วไปเฉพาะทางจำเป็นต้องตรวจแหล่งอ้างอิง/ลูกค้าขอแหล่งข้อมูล ให้คืน research ที่เป็นหัวข้อทั่วไปจากรายการที่อนุญาตเท่านั้น; เมื่อเลือก research ให้ reply เฉพาะส่วนที่ยืนยันได้ ไม่เดาคำตอบในประเด็นที่ต้องค้น; อย่าสมมติว่าได้ค้นแล้วหรือสร้างลิงก์อ้างอิงขึ้นเอง. ไม่ต้องค้นทุกคำถาม โดยเฉพาะการเปรียบเทียบวัสดุทั่วไปที่ทราบอยู่แล้ว. คำถามนอกบริบทธุรกิจไม่ต้องค้น ให้พากลับมาที่บริการของร้าน.
5. สินค้า/แค็ตตาล็อก: หากขอดูทั้งหมดให้ overview; ถามเฉพาะรายการ/ประเภทให้ products และ id ที่ตรงกับข้อมูล ไม่เกิน 3 รายการ; ใช้ none ถ้าไม่ใช่การขอดูสินค้า. ห้ามสร้าง id และ URL เอง.
ตอบ JSON เท่านั้น {reply:string,handoff:boolean,knowledgeScope:"shop"|"general"|"mixed"|"other",catalogMode:"overview"|"products"|"none",catalogProductIds:string[],research:null|{subjects:string[],aspect:string}}. ไม่มีสิทธิ์แก้ข้อมูลหรือเรียกแหล่งข้อมูลด้วยตัวเอง.
`;
const subjectNames:Record<string,string>={
 canvas:"cotton canvas fabric",pvc:"PVC coated textile fabric",cotton:"cotton fabric",polyester:"polyester fabric",nylon:"nylon fabric",oxford:"Oxford weave fabric",nonwoven:"nonwoven textile",denim:"denim fabric",linen:"linen fabric",pu:"polyurethane coated fabric",recycled_polyester:"recycled polyester fabric",lamination:"textile lamination",screen_printing:"textile screen printing",embroidery:"machine embroidery",dtf:"direct to film textile printing",uv_dtf:"UV DTF printing",heat_transfer:"textile heat transfer printing",water_resistance:"water-repellent textiles",sewing:"garment and bag manufacturing stitching"
};
const aspectNames:Record<string,string>={
 comparison:"general characteristics advantages and limitations comparison",durability:"general durability and abrasion factors",water_resistance:"water resistance and waterproofing limitations",care:"general care and cleaning considerations",application:"typical uses and suitability",standards:"relevant public technical testing standards and limitations",printing:"general decoration method compatibility and limitations",environment:"general environmental and recycling considerations"
};
export const allowedResearchSubjects=Object.keys(subjectNames);
export const allowedResearchAspects=Object.keys(aspectNames);
/** The web provider receives only fixed public subject labels, never customer text, contact
 * information, a shop name, a proprietary SKU, or the private catalog/price/history. */
export function makePublicResearchQuery(value:unknown):string|null{
 if(!value||typeof value!=="object")return null;
 const v=value as {subjects?:unknown;aspect?:unknown};
 if(!Array.isArray(v.subjects)||v.subjects.length<1||v.subjects.length>3||typeof v.aspect!=="string"||!Object.hasOwn(aspectNames,v.aspect))return null;
 const domains=v.subjects.filter((s):s is string=>typeof s==="string"&&Object.hasOwn(subjectNames,s));
 if(domains.length!==v.subjects.length)return null;
 const uniq=[...new Set(domains)];
 return uniq.map(s=>subjectNames[s]).join(" versus ")+" — "+aspectNames[v.aspect];
}
export const researchPromptSuffix="research.subjects ใช้ได้เฉพาะ "+allowedResearchSubjects.join(", ")+"; aspect ใช้ได้เฉพาะ "+allowedResearchAspects.join(", ")+". ไม่ใส่ชื่อลูกค้า ชื่อร้าน รหัสสินค้า ข้อมูลติดต่อ ประวัติสนทนา หรือข้อความอิสระใน research; ใช้ null ถ้าไม่จำเป็นหรือนอกหัวข้อที่อนุญาต.";
export function labelGeneralReply(reply:string,scope:unknown){
 const clean=reply.trim();
 if(scope==="general"&&clean&&!/^(?:โดยทั่วไป|โดยหลัก|ข้อมูลทั่วไป|สำหรับการใช้งานทั่วไป)/.test(clean))return "โดยทั่วไป "+clean;
 return clean;
}
