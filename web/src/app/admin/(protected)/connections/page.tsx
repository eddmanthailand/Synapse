type ConnectionStatus = "not-configured" | "online" | "invalid" | "restricted" | "unavailable";

export const dynamic = "force-dynamic";

const statusLabels: Record<ConnectionStatus, string> = {
  "not-configured": "ยังไม่ได้ตั้งค่า",
  online: "ออนไลน์",
  invalid: "API key ใช้ไม่ได้",
  restricted: "สิทธิ์หรือแพ็กเกจมีปัญหา",
  unavailable: "ตรวจสอบไม่ได้",
};

async function checkConnection(url: string, apiKey: string | undefined): Promise<ConnectionStatus> {
  if (!apiKey?.trim()) return "not-configured";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "no-store",
      signal: controller.signal,
    });

    if (response.ok) return "online";
    if (response.status === 401) return "invalid";
    if (response.status === 403) return "restricted";
    return "unavailable";
  } catch {
    return "unavailable";
  } finally {
    clearTimeout(timeout);
  }
}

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

export default async function AdminConnectionsPage() {
  const [openRouterStatus, thunderStatus] = await Promise.all([
    checkConnection("https://openrouter.ai/api/v1/key", process.env.OPENROUTER_API_KEY),
    checkConnection("https://api.thunder.in.th/v1/me", process.env.THUNDER_API_KEY),
  ]);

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
      <p className="connections-footnote">
        การตรวจสถานะยืนยันการเข้าถึง API เท่านั้น ยังไม่ส่งคำถาม AI ตรวจสลิป หรือสร้างรายการชำระเงินจริง
      </p>
    </section>
  );
}
