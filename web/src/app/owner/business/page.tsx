import Link from "next/link";

type Field = {
  label: string;
  placeholder: string;
  multiline?: boolean;
};

type Section = {
  id: string;
  number: string;
  title: string;
  description: string;
  fields: Field[];
};

const sections: Section[] = [
  {
    id: "basic",
    number: "01",
    title: "ข้อมูลพื้นฐานธุรกิจ",
    description: "ข้อมูลสำหรับแนะนำธุรกิจและให้ลูกค้าติดต่อได้",
    fields: [
      { label: "ชื่อธุรกิจ", placeholder: "เช่น โรงงานผลิตบรรจุภัณฑ์ ABC" },
      { label: "ประเภทธุรกิจ", placeholder: "เช่น รับผลิตตามสั่ง, บริการติดตั้ง" },
      { label: "ช่องทางติดต่อ", placeholder: "โทรศัพท์, อีเมล หรือ LINE OA" },
      { label: "เวลาให้บริการ", placeholder: "เช่น จันทร์–ศุกร์ 09:00–18:00" },
      { label: "ที่ตั้งหรือพื้นที่ให้บริการ", placeholder: "ระบุจังหวัด พื้นที่ หรือบริการออนไลน์", multiline: true },
    ],
  },
  {
    id: "brand",
    number: "02",
    title: "แบรนด์และเรื่องราว",
    description: "เล่าที่มา จุดเด่น และกลุ่มลูกค้าที่เหมาะกับธุรกิจ",
    fields: [
      { label: "เรื่องราวของธุรกิจ", placeholder: "เริ่มต้นธุรกิจนี้อย่างไร และอยากให้ลูกค้าจดจำอะไร", multiline: true },
      { label: "จุดเด่นและกลุ่มลูกค้า", placeholder: "อธิบายความแตกต่างและลูกค้าที่คุณให้บริการได้ดีที่สุด", multiline: true },
    ],
  },
  {
    id: "offerings",
    number: "03",
    title: "สินค้าและบริการ",
    description: "เพิ่มรายการหลักที่ธุรกิจรับผลิตหรือให้บริการ",
    fields: [
      { label: "รายการหลักที่รับทำ", placeholder: "สรุปสินค้า/บริการหลัก คั่นแต่ละรายการด้วยบรรทัดใหม่", multiline: true },
      { label: "ตัวเลือกหรือสเปกที่ลูกค้าเลือกได้", placeholder: "เช่น ขนาด, วัสดุ, จำนวน, รูปแบบบริการ", multiline: true },
    ],
  },
  {
    id: "pricing",
    number: "04",
    title: "ราคาและกติกาเสนอราคา",
    description: "ระบุข้อมูลเริ่มต้นเพื่อให้ทีมงานและ AI ไม่คาดเดาราคา",
    fields: [
      { label: "ราคาเริ่มต้นหรือช่วงราคา", placeholder: "เช่น เริ่มต้นที่ ... บาท หรือประเมินตามรายละเอียด" },
      { label: "จำนวนขั้นต่ำและเงื่อนไขราคา", placeholder: "ระบุขั้นต่ำ ส่วนลด และปัจจัยที่มีผลต่อราคา", multiline: true },
    ],
  },
  {
    id: "policies",
    number: "05",
    title: "เงื่อนไขการให้บริการ",
    description: "กำหนดเงื่อนไขที่ลูกค้าควรรู้ก่อนยืนยันงาน",
    fields: [
      { label: "การชำระเงินและการจัดส่ง", placeholder: "มัดจำ ช่องทางชำระ การส่งมอบหรือรับสินค้า", multiline: true },
      { label: "การรับประกัน การยกเลิก และข้อจำกัด", placeholder: "ระบุขอบเขตและกรณียกเว้น", multiline: true },
    ],
  },
  {
    id: "workflow",
    number: "06",
    title: "ขั้นตอนการทำงาน",
    description: "ช่วยให้ลูกค้าเข้าใจขั้นตอนและเวลาที่ต้องเตรียม",
    fields: [
      { label: "ลำดับขั้นตอนและระยะเวลา", placeholder: "เช่น รับบรีฟ → ประเมินราคา → อนุมัติตัวอย่าง → ผลิต", multiline: true },
      { label: "สิ่งที่ลูกค้าต้องเตรียม", placeholder: "ข้อมูล ไฟล์ หรือการอนุมัติที่จำเป็น", multiline: true },
    ],
  },
  {
    id: "faq",
    number: "07",
    title: "คำถามที่พบบ่อย",
    description: "รวบรวมคำตอบที่ธุรกิจยืนยันแล้วเพื่อใช้ตอบลูกค้า",
    fields: [
      { label: "คำถามและคำตอบ", placeholder: "ตัวอย่าง: ใช้เวลาผลิตกี่วัน? — ระยะเวลาเริ่มต้น ... วันหลังอนุมัติ", multiline: true },
    ],
  },
  {
    id: "proof",
    number: "08",
    title: "ผลงานและความน่าเชื่อถือ",
    description: "ใส่ผลงาน รีวิว หรือใบรับรองที่ได้รับอนุญาตให้นำเสนอ",
    fields: [
      { label: "ประสบการณ์ รีวิว และใบรับรอง", placeholder: "ระบุรายละเอียดและสิ่งที่ยืนยันได้", multiline: true },
    ],
  },
  {
    id: "media",
    number: "09",
    title: "คลังรูปภาพและไฟล์",
    description: "จัดระเบียบโลโก้ ภาพทีม และไฟล์ประกอบของธุรกิจ",
    fields: [
      { label: "ไฟล์ที่ต้องการเตรียม", placeholder: "เช่น โลโก้ ภาพทีม คู่มือ หรือเอกสารประกอบ", multiline: true },
    ],
  },
  {
    id: "lead-questions",
    number: "10",
    title: "ข้อมูลที่ต้องถามลูกค้า",
    description: "วางคำถามเพื่อเก็บรายละเอียดให้พอสำหรับประเมินงาน",
    fields: [
      { label: "คำถามที่ใช้รับความต้องการ", placeholder: "เช่น งบประมาณ จำนวน พื้นที่ และวันที่ต้องการ", multiline: true },
    ],
  },
  {
    id: "ai-rules",
    number: "11",
    title: "กติกาการตอบของ AI Admin",
    description: "กำหนดน้ำเสียง ขอบเขต และเงื่อนไขส่งต่อให้คนดูแล",
    fields: [
      { label: "แนวทางการตอบ", placeholder: "เช่น ใช้ภาษาสุภาพ กระชับ และถามเพิ่มเมื่อข้อมูลไม่พอ", multiline: true },
      { label: "เรื่องที่ห้ามคาดเดาหรือควรส่งต่อ", placeholder: "ระบุสิ่งที่ต้องให้พนักงานยืนยัน", multiline: true },
    ],
  },
  {
    id: "privacy",
    number: "12",
    title: "ความเป็นส่วนตัวและการใช้ข้อมูล",
    description: "บอกลูกค้าว่าจะเก็บข้อมูลใดและนำไปใช้เพื่ออะไร",
    fields: [
      { label: "คำชี้แจงการเก็บและใช้ข้อมูล", placeholder: "ระบุวัตถุประสงค์และระยะเวลาจัดเก็บข้อมูลลูกค้า", multiline: true },
    ],
  },
];

function ProfileField({ field }: { field: Field }) {
  return (
    <label className="profile-field">
      <span>{field.label}</span>
      {field.multiline ? (
        <textarea placeholder={field.placeholder} rows={4} />
      ) : (
        <input placeholder={field.placeholder} />
      )}
    </label>
  );
}

export default function BusinessProfilePage() {
  return (
    <div className="business-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow dark-eyebrow">BUSINESS SETUP</p>
          <h1>ข้อมูลธุรกิจ</h1>
          <p>รวมข้อมูลมาตรฐานไว้หน้าเดียว คลิกหัวข้อเพื่อเลื่อนไปแก้ไขส่วนนั้น</p>
        </div>
        <Link className="back-link" href="/owner">
          ← กลับภาพรวม
        </Link>
      </div>

      <div className="setup-banner" role="status">
        <span className="setup-banner-mark" aria-hidden="true">i</span>
        <p>
          <strong>หน้าจอออกแบบพร้อมแล้ว</strong>
          <span>การบันทึกและโหลดข้อมูลจริงจะเปิดหลังเชื่อมฐานข้อมูล Supabase</span>
        </p>
      </div>

      <div className="business-layout">
        <nav className="section-nav" aria-label="หัวข้อข้อมูลธุรกิจ">
          <p>หัวข้อในหน้านี้</p>
          {sections.map((section) => (
            <a href={`#${section.id}`} key={section.id}>
              <span>{section.number}</span>
              {section.title}
            </a>
          ))}
        </nav>

        <div className="profile-sections">
          {sections.map((section) => (
            <section
              aria-labelledby={`${section.id}-title`}
              className="profile-section"
              id={section.id}
              key={section.id}
            >
              <div className="profile-section-heading">
                <span>{section.number}</span>
                <div>
                  <h2 id={`${section.id}-title`}>{section.title}</h2>
                  <p>{section.description}</p>
                </div>
              </div>
              <div className="profile-fields">
                {section.fields.map((field) => (
                  <ProfileField field={field} key={field.label} />
                ))}
              </div>
            </section>
          ))}

          <div className="profile-actions">
            <p>เมื่อเชื่อม Supabase แล้ว ส่วนนี้จะโหลดข้อมูลและบันทึกลง tenant ของคุณ</p>
            <button disabled type="button">บันทึกข้อมูล</button>
          </div>
        </div>
      </div>
    </div>
  );
}
