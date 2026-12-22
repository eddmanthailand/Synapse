export default function AdminConnectionsPage() {
  const openRouterReady = Boolean(process.env.OPENROUTER_API_KEY?.trim());

  return (
    <section className="connections-page">
      <p className="eyebrow dark-eyebrow">SUPER ADMIN</p>
      <h1>การเชื่อมต่อ</h1>
      <p className="connections-intro">
        จัดการบริการที่ผู้ช่วย AI ระดับแพลตฟอร์มใช้ โดยเก็บข้อมูลรับรองไว้ฝั่งเซิร์ฟเวอร์
      </p>

      <article className="connection-card">
        <div className="connection-card-heading">
          <div>
            <p className="connection-provider">AI PROVIDER</p>
            <h2>OpenRouter</h2>
          </div>
          <span className={`connection-status${openRouterReady ? " is-connected" : ""}`}>
            <span aria-hidden="true" className="connection-status-dot" />
            {openRouterReady ? "พร้อมใช้งาน" : "ยังไม่ได้ตั้งค่า"}
          </span>
        </div>
        <p className="connection-description">
          ใช้ OpenRouter เป็นช่องทางให้ AI ผู้ช่วยในหลังบ้านเรียกใช้งานโมเดล
        </p>
        {openRouterReady ? (
          <div className="connection-safe-note" role="status">
            พบ secret ใน runtime ของ Worker แล้ว ค่าคีย์จะไม่แสดงบนหน้านี้
          </div>
        ) : (
          <div className="connection-setup-note">
            <strong>ตั้งค่า API key ใน Cloudflare Worker Secrets</strong>
            <span>
              เพิ่ม secret ชื่อ <code>OPENROUTER_API_KEY</code> ให้ Worker <code>synapse</code>
              แล้ว deploy เวอร์ชันใหม่เพื่อให้ระบบตรวจพบ
            </span>
          </div>
        )}
      </article>
    </section>
  );
}
