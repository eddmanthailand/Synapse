import {platformConnections,statusLabels,type ConnectionStatus,type UsageResult} from "@/lib/platform-connections";
export const dynamic="force-dynamic";

function ConnectionCard({
  name,
  category,
  description,
  status,
}: {
  name: string;
  category: string;
  description: string;
  status: ConnectionStatus;
}) {
  return (
    <article className="connection-card">
      <div className="connection-card-heading">
        <div>
          <p className="connection-provider">{category}</p>
          <h2>{name}</h2>
        </div>
        <span className={`connection-status${status === "online" ? " is-connected" : ""}`}>
          <span aria-hidden="true" className="connection-status-dot" />
          {statusLabels[status]}
        </span>
      </div>
      <p className="connection-description">{description}</p>
      {status === "not-configured" ? (
        <div className="connection-setup-note">
          <strong>ยังไม่พบ API key ใน Production Worker</strong>
          <span>
            เพิ่ม secret ฝั่งเซิร์ฟเวอร์ใน Cloudflare Worker <code>synapse</code> แล้วโหลดหน้านี้ใหม่
          </span>
        </div>
      ) : status === "online" ? (
        <div className="connection-safe-note" role="status">
          ตรวจสอบ API key กับผู้ให้บริการแล้ว ค่าคีย์ไม่ถูกแสดงบนหน้านี้
        </div>
      ) : (
        <div className="connection-setup-note" role="status">
          ระบบตรวจไม่ผ่านหรือผู้ให้บริการไม่ตอบสนอง ตรวจสถานะ key และแพ็กเกจจากบัญชีผู้ให้บริการ
        </div>
      )}
    </article>
  );
}

function UsageCard({ name, description, usage }: { name: string; description: string; usage: UsageResult }) {
  return (
    <article className="connection-card usage-card">
      <div className="connection-card-heading">
        <div>
          <p className="connection-provider">PLATFORM USAGE</p>
          <h2>{name}</h2>
        </div>
        <span className={`connection-status${usage.status === "online" ? " is-connected" : ""}`}>
          <span aria-hidden="true" className="connection-status-dot" />
          {usage.status === "online" ? "เชื่อมต่อได้" : statusLabels[usage.status]}
        </span>
      </div>
      <p className="connection-description">{description}</p>
      {usage.status === "online" && usage.items.length > 0 ? (
        <ul className="usage-list">
          {usage.items.map((item) => (
            <li key={`${name}-${item.label}`}>
              <span>{item.label}</span>
              <strong>
                {new Intl.NumberFormat("th-TH", { maximumFractionDigits: 2 }).format(item.quantity)} {item.unit}
                {item.costUsd !== null ? ` · $${item.costUsd.toFixed(2)}` : ""}
              </strong>
            </li>
          ))}
        </ul>
      ) : usage.status === "online" ? (
        <div className="connection-safe-note" role="status">เชื่อมต่อสำเร็จ แต่ยังไม่มี usage รายการที่รองรับในรอบนี้</div>
      ) : (
        <div className="connection-setup-note" role="status">{usage.note}</div>
      )}
      {usage.status === "online" && <p className="usage-note">{usage.note}</p>}
    </article>
  );
}

export default async function AdminConnectionsPage() {
  const {openRouterStatus,thunderStatus,cloudflareUsage,supabaseUsage}=await platformConnections();

  return (
    <section className="connections-page">
      <p className="eyebrow dark-eyebrow">SUPER ADMIN</p>
      <h1>การเชื่อมต่อ</h1>
      <p className="connections-intro">
        สถานะ API key ตรวจจากผู้ให้บริการโดยตรง โดยเก็บและเรียกใช้ key ฝั่งเซิร์ฟเวอร์เท่านั้น
      </p>

      <div className="connections-list">
        <ConnectionCard
          name="OpenRouter"
          category="AI PROVIDER · SUPER ADMIN"
          description="ช่องทางโมเดล AI สำหรับผู้ช่วยในระบบหลังบ้าน"
          status={openRouterStatus}
        />
        <ConnectionCard
          name="Thunder"
          category="PAYMENT · SUPER ADMIN"
          description="บัญชีกลางสำหรับตรวจสลิปและสร้าง QR ชำระค่าสมาชิก Owner"
          status={thunderStatus}
        />
      </div>
      <div className="usage-section-heading">
        <h2>การใช้งานแพลตฟอร์ม</h2>
        <p>ยอดตั้งแต่ต้นรอบเดือน</p>
      </div>
      <div className="connections-list">
        <UsageCard
          name="Cloudflare"
          description="การใช้ Workers และค่าใช้จ่ายของบัญชี Cloudflare"
          usage={cloudflareUsage}
        />
        <UsageCard
          name="Supabase"
          description="การใช้ทรัพยากรขององค์กร Supabase ตามรายการ usage meters"
          usage={supabaseUsage}
        />
      </div>
      <p className="connections-footnote">
        การตรวจสถานะยืนยันการเข้าถึง API เท่านั้น ยังไม่ส่งคำถาม AI ตรวจสลิป หรือสร้างรายการชำระเงินจริง ส่วน usage ต้องใช้ token แบบอ่านอย่างเดียว และผู้ให้บริการไม่ส่งโควตาแพ็กเกจครบทุกตัว
      </p>
    </section>
  );
}
