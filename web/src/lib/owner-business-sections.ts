import {shopResponseOptions,shopResponseKeys} from "@/lib/ai/shop-response-settings";
export const businessSections = [
  { title: "ข้อมูลพื้นฐาน", fields: [["name", "ชื่อร้าน / แบรนด์ที่ลูกค้าเห็น"], ["legal_name", "ชื่อบริษัทตามกฎหมาย (ไม่บังคับ)"], ["type", "ลักษณะงานรับสั่งทำ"], ["contact", "รายละเอียดติดต่อเพิ่มเติม (ไม่บังคับ)"], ["hours", "หมายเหตุเวลาให้บริการหน้าร้าน (ไม่บังคับ)"], ["physical_address", "ที่อยู่จริงของธุรกิจ"], ["service_area", "พื้นที่ให้บริการ / จัดส่ง"], ["location", "ข้อมูลที่ตั้งและพื้นที่เดิม (ถ้ามี)"]] },
  { title: "แบรนด์และเรื่องราว", fields: [["story", "เรื่องราว วิสัยทัศน์ และพันธกิจ"], ["brand", "จุดเด่นและกลุ่มลูกค้า"]] },
  { title: "", fields: [] }, // Former section-2; keep other deep links.
  { title: "ขั้นตอนการทำงาน", fields: [["workflow", "ขั้นตอนบริการและสิ่งที่ลูกค้าต้องเตรียม"]] },
  { title: "ผลงานและความน่าเชื่อถือ", fields: [["proof", "ผลงาน ประสบการณ์ และใบรับรอง"]] },
  { title: "รูปภาพและไฟล์", fields: [["files", "รายละเอียดสื่อและเอกสารธุรกิจ"]] },
  { title: "การตอบลูกค้า", fields: [["intake", "ข้อมูลที่ต้องสอบถามลูกค้า"], ["ai_rules", "บันทึกแนวทางการตอบและส่งต่อ (ให้ AI ผู้ช่วยตรวจและแนะนำ)"], ...shopResponseKeys.map(k=>[k,shopResponseOptions[k].label])] },
  { title: "ความเป็นส่วนตัว", fields: [["privacy", "การเก็บและใช้ข้อมูล"]] },
];
