export const brandGroups = [
  {
    title: "01 · ตัวตนของธุรกิจ",
    description: "บอกที่มา เป้าหมาย และสิ่งที่แบรนด์ให้ความสำคัญ",
    fields: [
      { key: "brand_history", label: "ประวัติและความเป็นมา", placeholder: "เริ่มต้นธุรกิจอย่างไร มีประสบการณ์ด้านใด" },
      { key: "brand_vision", label: "วิสัยทัศน์", placeholder: "อยากให้ธุรกิจเติบโตหรือสร้างผลลัพธ์อะไรในอนาคต" },
      { key: "brand_mission", label: "พันธกิจ", placeholder: "ธุรกิจตั้งใจทำอะไรให้ลูกค้าในแต่ละวัน" },
      { key: "brand_values", label: "ค่านิยมและหลักการทำงาน", placeholder: "เช่น ความโปร่งใส คุณภาพ ความตรงต่อเวลา" },
    ],
  },
  {
    title: "02 · จุดขายและความแตกต่าง",
    description: "สิ่งที่ลูกค้าควรรู้เพื่อเลือกใช้บริการของธุรกิจ",
    fields: [
      { key: "brand_strengths", label: "จุดเด่นของธุรกิจ", placeholder: "เช่น ความชำนาญ งานละเอียด หรือการควบคุมคุณภาพ" },
      { key: "brand_differentiators", label: "ความแตกต่างจากคู่แข่ง", placeholder: "สิ่งที่ธุรกิจทำได้แตกต่างหรือให้คุณค่าเพิ่มแก่ลูกค้า" },
    ],
  },
  {
    title: "03 · กลุ่มลูกค้า",
    description: "ช่วยให้ AI เข้าใจว่าควรสื่อสารกับใคร และควรเน้นประโยชน์อะไร",
    fields: [
      { key: "brand_audience", label: "กลุ่มลูกค้าเป้าหมาย", placeholder: "เช่น เจ้าของแบรนด์รายใหม่ ธุรกิจที่ต้องการผลิตตามแบบ" },
      { key: "brand_customer_needs", label: "ความต้องการหลักของลูกค้า", placeholder: "เช่น สั่งผลิตจำนวนเหมาะสม ควบคุมต้นทุน หรือส่งตรงตามกำหนด" },
    ],
  },
] as const;

export const brandFieldKeys = brandGroups.flatMap(group => group.fields.map(field => field.key));
export type BrandFieldKey = (typeof brandFieldKeys)[number];
