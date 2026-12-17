import Link from "next/link";

export default function OwnerHome() {
  return (
    <div className="owner-page">
      <section className="owner-welcome">
        <p className="eyebrow dark-eyebrow">WORKSPACE</p>
        <h1>เริ่มจัดการธุรกิจ</h1>
        <p>
          ตั้งค่าข้อมูลธุรกิจของคุณก่อน แล้วค่อยต่อยอดไปยังลูกค้า งานบริการ และ AI
          Admin ใน workspace เดียวกัน
        </p>
      </section>

      <section className="next-step-card" aria-labelledby="next-step-title">
        <div className="step-number">01</div>
        <div>
          <p className="eyebrow dark-eyebrow">เริ่มต้นใช้งาน</p>
          <h2 id="next-step-title">ตั้งค่าข้อมูลธุรกิจ</h2>
          <p>
            รวมข้อมูลสำคัญไว้ในหน้าเดียว และเลือกหัวข้อเพื่อเลื่อนไปยังส่วนนั้นได้
          </p>
        </div>
        <Link className="primary-link" href="/owner/business">
          เปิดหน้าตั้งค่า <span aria-hidden="true">→</span>
        </Link>
      </section>

      <p className="owner-footnote">
        พื้นที่นี้จำกัดไว้สำหรับบัญชี Owner คนแรกในช่วงทดสอบภายใน
      </p>
    </div>
  );
}
