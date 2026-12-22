import Link from "next/link";
import { ownerCatalogHarness } from "@/lib/owner-catalog-harness";

const businessTypes = [
  { key: "make-to-order", label: "สั่งผลิตสินค้า", state: "เริ่มก่อน" },
  { key: "projects", label: "งานโครงการ", state: "ลำดับ 2" },
  { key: "classes", label: "คลาสและกิจกรรม", state: "ลำดับ 3" },
  { key: "services", label: "งานบริการ", state: "ลำดับ 4" },
  { key: "accommodation", label: "ธุรกิจที่พัก", state: "ลำดับ 5" },
  { key: "rentals", label: "เช่าทรัพย์สิน", state: "ลำดับ 6" },
];

const profileSections = [
  ["ข้อมูลพื้นฐาน", "ชื่อธุรกิจ ประเภท ช่องทางติดต่อ เวลาทำการ และพื้นที่ให้บริการ"],
  ["แบรนด์และเรื่องราว", "ประวัติ วิสัยทัศน์ ค่านิยม จุดเด่น และกลุ่มลูกค้า"],
  ["รายการตามแบบธุรกิจ", "เชื่อมไปยังเมนูรายการ ไม่ทำฟอร์มสินค้าและราคา ซ้ำในหน้านี้"],
  ["ขั้นตอนการทำงาน", "ลำดับบริการ ระยะเวลา สิ่งที่ลูกค้าต้องเตรียม และสถานะงาน"],
  ["ผลงานและความน่าเชื่อถือ", "ตัวอย่างงาน รีวิว ใบรับรอง และประสบการณ์ที่ยืนยันได้"],
  ["รูปภาพและไฟล์ทั่วไป", "โลโก้ ภาพทีม และเอกสารธุรกิจที่ไม่ใช่ภาพสินค้า"],
  ["การรับลูกค้า", "คำถามที่ต้องใช้เก็บความต้องการก่อนประเมินหรือรับงาน"],
  ["ความเป็นส่วนตัว", "ข้อมูลที่เก็บ วัตถุประสงค์ ระยะเวลา และคำชี้แจงลูกค้า"],
];

const productionMappings = [
  ["สินค้าและรายละเอียด", "รายการผลิต", "รายการสินค้า/บริการ"],
  ["ตัวเลือก ขนาด วัสดุ และสเปก", "ตัวเลือกและตารางสเปก", "ตัวเลือกของรายการผลิต"],
  ["จำนวนขั้นต่ำและราคา", "ราคาเริ่มต้นหรือขั้นจำนวน", "กติกาคิดราคาของรายการ"],
  ["ไฟล์แบบและภาพอ้างอิง", "ไฟล์ที่แนบกับคำขอ", "ไฟล์งานและสื่อของรายการ"],
  ["จำนวน วันที่ และสถานที่ส่ง", "รายละเอียดคำขอผลิต", "รายการงานของลูกค้า"],
  ["ใบเสนอราคาและการอนุมัติ", "รายการเสนอราคา", "ใบเสนอราคาและรายการราคา"],
  ["ขั้นตอนและความคืบหน้าผลิต", "สถานะปัจจุบันและประวัติ", "รายการงานและประวัติสถานะ"],
];

const conversationFlow = [
  "เข้าใจว่าสินค้าหรือชิ้นงานที่ลูกค้าต้องการคืออะไร",
  "ถามตัวเลือกและสเปกที่จำเป็น เช่น วัสดุ ขนาด สี หรืองานพิมพ์",
  "เก็บจำนวนขั้นต่ำ จำนวนที่ต้องการ และไฟล์หรือภาพอ้างอิง",
  "ถามกำหนดส่งและพื้นที่จัดส่งเมื่อเกี่ยวข้อง",
  "ทวนรายละเอียดที่เก็บได้ แล้วส่งต่อให้ Owner ประเมินราคาและยืนยันงาน",
];

export default function AdminBusinessFormsPage() {
  return (
    <section className="business-templates-page">
      <header className="business-templates-heading">
        <div>
          <p className="eyebrow dark-eyebrow">OWNER FORM TEMPLATES</p>
          <h1>ฟอร์มธุรกิจ</h1>
          <p>กำหนดข้อมูลที่ Owner กรอก การเชื่อมโยงข้อมูล และแนวทางที่ AI ใช้คุยกับลูกค้า</p>
        </div>
        <span className="business-templates-status">เริ่มจากสั่งผลิตสินค้า</span>
      </header>

      <nav className="business-type-tabs" aria-label="กลุ่มธุรกิจ">
        {businessTypes.map((businessType, index) => (
          <button
            aria-current={index === 0 ? "page" : undefined}
            className={index === 0 ? "is-active" : ""}
            disabled={index !== 0}
            key={businessType.key}
            type="button"
          >
            <span>{businessType.label}</span>
            <small>{businessType.state}</small>
          </button>
        ))}
      </nav>

      <div className="business-template-note" role="status">
        แม่แบบสั่งผลิตเป็นแบบแรก ส่วนหมวดอื่นจะแสดงเมื่อเริ่มออกแบบตามลำดับงาน
      </div>
      <p><Link className="back-link" href="/admin/business-form-preview">เปิดพื้นที่ทดสอบข้อมูลธุรกิจ →</Link></p>

      <div className="business-template-grid">
        <section className="business-template-card" aria-labelledby="business-profile-sections">
          <header>
            <p className="eyebrow dark-eyebrow">ข้อมูลของ Owner</p>
            <h2 id="business-profile-sections">ข้อมูลธุรกิจ 8 หมวด</h2>
            <p>ข้อเท็จจริงและกติกาของร้านใช้เป็นบริบทให้ AI ตอบลูกค้า</p>
          </header>
          <ol className="business-profile-template-list">
            {profileSections.map(([title, description], index) => (
              <li key={title}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <div><strong>{title}</strong><p>{description}</p></div>
              </li>
            ))}
          </ol>
        </section>

        <section className="business-template-card" aria-labelledby="production-fields-title">
          <header>
            <p className="eyebrow dark-eyebrow">แม่แบบเฉพาะกลุ่ม</p>
            <h2 id="production-fields-title">สั่งผลิตสินค้า</h2>
            <p>คำขอผลิตเก็บแยกจากข้อมูลอ้างอิงของรายการสินค้า</p>
          </header>
          <div className="business-form-mapping-wrap">
            <table className="business-form-mapping">
              <thead><tr><th>ข้อมูลจากฟอร์ม</th><th>เชื่อมไปยัง</th></tr></thead>
              <tbody>
                {productionMappings.map(([field, purpose, destination]) => (
                  <tr key={field}>
                    <td><strong>{field}</strong><small>{purpose}</small></td>
                    <td>{destination}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="business-template-footnote">ปลายทางนี้เป็นโครงตามแผน ยังไม่ได้เชื่อม schema หรือการบันทึกจริง</p>
        </section>

        <section className="business-template-card business-conversation-harness" aria-labelledby="conversation-harness-title">
          <header>
            <p className="eyebrow dark-eyebrow">AI CUSTOMER CONVERSATION</p>
            <h2 id="conversation-harness-title">Harness สำหรับงานสั่งผลิต</h2>
            <p>ใช้ flow ร่วมกัน แล้วเติมกติกาการตอบของธุรกิจ Owner รายนี้</p>
          </header>
          <ol>
            {conversationFlow.map((step) => <li key={step}>{step}</li>)}
          </ol>
          <div className="business-harness-rule">
            <strong>บริบทที่ต้องอ่านต่อ tenant</strong>
            <p>น้ำเสียง วิธีตอบ ข้อห้ามหรือสิ่งที่ห้ามรับปาก และเงื่อนไขส่งต่อคนจากข้อมูลธุรกิจของ Owner</p>
          </div>
          <div className="business-harness-rule is-caution">
            <strong>กติกาสำคัญ</strong>
            <p>ไม่เดาราคา ไม่ยืนยันกำหนดส่งหรือรับงานแทน Owner เมื่อข้อมูลหรือกติกายังไม่ครบ</p>
          </div>
        </section>
        <section className="business-template-card business-conversation-harness" aria-labelledby="owner-catalog-harness-title">
          <header><p className="eyebrow dark-eyebrow">AI OWNER HELPER · MAKE TO ORDER</p><h2 id="owner-catalog-harness-title">Harness ช่วย Owner ตั้งค่าสินค้าและวัตถุดิบ</h2><p>กติกาเฉพาะแม่แบบ ใช้จริงในตัวตรวจข้อมูลทดสอบ; ยังไม่เชื่อมโมเดลแชท</p></header>
          <ol>{ownerCatalogHarness.steps.map(step=><li key={step}>{step}</li>)}</ol>
          <div className="business-harness-rule"><strong>ขอบเขตและข้อควรระวัง</strong><ul>{ownerCatalogHarness.safeguards.map(step=><li key={step}>{step}</li>)}</ul></div>
          <p><Link className="back-link" href="/admin/business-catalog-preview">เปิดตัวอย่างสินค้าและวัตถุดิบ →</Link></p>
        </section>
      </div>
    </section>
  );
}
