const profiles = [
  {
    key: "owner",
    number: "01",
    eyebrow: "OWNER CUSTOMER EXPERIENCE",
    title: "AI Admin ของ Owner",
    description:
      "ตอบคำถามลูกค้าบน Landing Page โดยใช้ข้อมูลของ Owner และเครื่องมือที่จำกัดอยู่ในธุรกิจนั้น",
    model: "openai/gpt-4o · ตัวอย่าง",
    markup: "1.50×",
    billingTitle: "หักเครดิต Owner",
    billingDescription: "1 เครดิต = 1 บาท · คำนวณจากต้นทุนจริงและอัตราแลกเปลี่ยนของรายการ",
    features: ["อ่านภาพ", "เรียกใช้เครื่องมือ", "ข้อมูลแยกตาม Owner"],
  },
  {
    key: "super-admin",
    number: "02",
    eyebrow: "PLATFORM OPERATIONS",
    title: "AI Admin ของ Super Admin",
    description:
      "ช่วยงานภายในระบบ Super Admin โดยใช้ข้อมูลระดับแพลตฟอร์มและเครื่องมือที่ได้รับอนุญาต",
    model: "google/gemini-2.5-flash · ตัวอย่าง",
    markup: "—",
    billingTitle: "ต้นทุนของแพลตฟอร์ม",
    billingDescription: "บันทึกแยกจากเครดิต Owner ไม่คิดค่าบริการไปยังธุรกิจของ Owner",
    features: ["อ่านภาพ", "เรียกใช้เครื่องมือ", "ข้อมูลระดับแพลตฟอร์ม"],
  },
];

export default function AdminAiModelPage() {
  return (
    <section className="ai-model-page">
      <header className="ai-model-heading">
        <div>
          <p className="eyebrow dark-eyebrow">SUPER ADMIN · AI CONFIGURATION</p>
          <h1>AI Model</h1>
          <p>ตั้งค่าโมเดลแยกตามบทบาท พร้อมดูความสามารถและแนวทางคิดต้นทุน</p>
        </div>
        <span className="ai-model-preview-pill"><span aria-hidden="true" /> Mockup</span>
      </header>

      <div className="ai-model-notice" role="status">
        <span className="ai-model-notice-icon" aria-hidden="true">i</span>
        <p>
          <strong>หน้าตัวอย่างสำหรับออกแบบ</strong>
          <span>รายการโมเดลและค่าตั้งค่าด้านล่างเป็นข้อมูลตัวอย่าง ยังไม่ได้ดึงจาก OpenRouter หรือบันทึกจริง</span>
        </p>
      </div>

      <div className="ai-model-capability-strip" aria-label="เกณฑ์โมเดลที่ต้องการ">
        <div>
          <span className="ai-model-capability-check" aria-hidden="true">✓</span>
          <span><strong>รับภาพ</strong><small>อ่านรูปภาพในคำขอได้</small></span>
        </div>
        <div>
          <span className="ai-model-capability-check" aria-hidden="true">✓</span>
          <span><strong>Tool Calling</strong><small>เรียกเครื่องมือฝั่งระบบได้</small></span>
        </div>
        <div>
          <span className="ai-model-capability-check is-muted" aria-hidden="true">↗</span>
          <span><strong>การเข้าถึงข้อมูล</strong><small>ผ่านเครื่องมือที่กำหนดสิทธิ์ไว้</small></span>
        </div>
      </div>

      <div className="ai-model-profiles">
        {profiles.map((profile) => (
          <article className={`ai-model-profile ai-model-profile-${profile.key}`} key={profile.key}>
            <header className="ai-model-profile-heading">
              <div className="ai-model-profile-number">{profile.number}</div>
              <div>
                <p className="ai-model-profile-eyebrow">{profile.eyebrow}</p>
                <h2>{profile.title}</h2>
              </div>
              <span className="ai-model-status">ยังไม่ตั้งค่า</span>
            </header>
            <p className="ai-model-profile-description">{profile.description}</p>

            <label className="ai-model-field">
              <span>โมเดล OpenRouter</span>
              <select defaultValue={profile.model} disabled>
                <option>{profile.model}</option>
              </select>
              <small>ตัวอย่างรายการ · จะกรองเฉพาะโมเดลที่รับภาพและรองรับเครื่องมือ</small>
            </label>

            <div className="ai-model-feature-list">
              {profile.features.map((feature) => (
                <span key={feature}><i aria-hidden="true">✓</i>{feature}</span>
              ))}
            </div>

            <div className="ai-model-pricing-row">
              <div><span>Markup</span><strong>{profile.markup}</strong></div>
              <div><span>ราคาโมเดล</span><strong>โหลดจาก OpenRouter</strong></div>
            </div>

            <div className="ai-model-billing-note">
              <span className="ai-model-billing-icon" aria-hidden="true">฿</span>
              <div><strong>{profile.billingTitle}</strong><p>{profile.billingDescription}</p></div>
            </div>
          </article>
        ))}
      </div>

      <footer className="ai-model-footer">
        <p>ต้นทุนจริงต่อคำขอจะอิงข้อมูล usage จาก OpenRouter ก่อนคำนวณยอดเครดิต</p>
        <button disabled type="button">บันทึกการตั้งค่า</button>
      </footer>
    </section>
  );
}
