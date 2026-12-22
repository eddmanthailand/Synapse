type ConnectionStatus = "not-configured" | "online" | "invalid" | "restricted" | "unavailable";
type UsageItem = { label: string; quantity: number; unit: string; costUsd: number | null };
type UsageResult = { status: ConnectionStatus; items: UsageItem[]; note: string };

export const dynamic = "force-dynamic";

const statusLabels: Record<ConnectionStatus, string> = {
  "not-configured": "ยังไม่ได้ตั้งค่า",
  online: "ออนไลน์",
  invalid: "API key ใช้ไม่ได้",
  restricted: "สิทธิ์หรือแพ็กเกจมีปัญหา",
  unavailable: "ตรวจสอบไม่ได้",
};

const monthStart = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
};

const today = () => new Date().toISOString().slice(0, 10);

function statusForResponse(status: number): ConnectionStatus {
  if (status === 401) return "invalid";
  if (status === 403) return "restricted";
  return "unavailable";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? value as Record<string, unknown>
    : null;
}

async function getCloudflareUsage(): Promise<UsageResult> {
  const token = process.env.CLOUDFLARE_USAGE_READ_TOKEN?.trim();
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  if (!token || !accountId) {
    return {
      status: "not-configured",
      items: [],
      note: "ต้องมี token สิทธิ์อ่าน Billing และ Account ID ก่อนจึงจะดึง usage ได้",
    };
  }

  const url = new URL(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/billable/usage`);
  url.searchParams.set("from", monthStart());
  url.searchParams.set("to", today());
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 403 || response.status === 404) {
        const legacy = await getLegacyCloudflareUsage(token, accountId);
        if (legacy.status === "online" || legacy.status === "restricted" || legacy.status === "invalid") return legacy;
      }
      return { status: statusForResponse(response.status), items: [], note: "อ่านข้อมูล usage จาก Cloudflare ไม่สำเร็จ" };
    }

    const payload = asRecord(await response.json());
    if (payload?.success !== true || !Array.isArray(payload.result)) {
      return { status: "unavailable", items: [], note: "รูปแบบข้อมูล usage จาก Cloudflare ไม่ตรงตามที่คาดไว้" };
    }

    const totals = new Map<string, UsageItem>();
    for (const raw of payload.result) {
      const row = asRecord(raw);
      const family = typeof row?.x_ProductFamilyName === "string" ? row.x_ProductFamilyName : "";
      if (!family.toLowerCase().includes("workers")) continue;
      const label = typeof row?.x_BillableMetricName === "string"
        ? row.x_BillableMetricName
        : typeof row?.ChargeDescription === "string" ? row.ChargeDescription : "Workers usage";
      const quantity = typeof row?.ConsumedQuantity === "number" ? row.ConsumedQuantity : 0;
      const unit = typeof row?.ConsumedUnit === "string" ? row.ConsumedUnit : "หน่วย";
      const cost = typeof row?.EffectiveCost === "number" ? row.EffectiveCost : null;
      const previous = totals.get(label);
      totals.set(label, {
        label,
        quantity: (previous?.quantity ?? 0) + quantity,
        unit,
        costUsd: cost === null ? previous?.costUsd ?? null : (previous?.costUsd ?? 0) + cost,
      });
    }

    return {
      status: "online",
      items: [...totals.values()],
      note: "ยอดสะสมตั้งแต่ต้นรอบเดือนตามข้อมูลบัญชี Cloudflare; API นี้ไม่ได้ส่งโควตาแพ็กเกจมาด้วย",
    };
  } catch {
    return { status: "unavailable", items: [], note: "เชื่อมต่อข้อมูล usage ของ Cloudflare ไม่สำเร็จ" };
  } finally {
    clearTimeout(timeout);
  }
}

async function getLegacyCloudflareUsage(token: string, accountId: string): Promise<UsageResult> {
  const url = new URL(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/billing/usage`);
  url.searchParams.set("metrics", "workersRequests,workersKVReads");
  url.searchParams.set("since", `${monthStart()}T00:00:00Z`);
  url.searchParams.set("until", `${today()}T23:59:59Z`);
  url.searchParams.set("time_delta", "day");
  url.searchParams.set("limit", "1000");

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    return { status: statusForResponse(response.status), items: [], note: "Cloudflare ปฏิเสธทั้ง API usage ปัจจุบันและ fallback แบบอ่านอย่างเดียว" };
  }

  const payload = asRecord(await response.json());
  if (payload?.success !== true || !Array.isArray(payload.result)) {
    return { status: "unavailable", items: [], note: "รูปแบบข้อมูล fallback จาก Cloudflare ไม่ตรงตามที่คาดไว้" };
  }
  const rows: unknown[] = payload.result;

  const metrics = [
    { key: "workersRequests", label: "Workers requests", unit: "requests" },
    { key: "workersKVReads", label: "Workers KV reads", unit: "reads" },
  ] as const;
  const items = metrics.flatMap(({ key, label, unit }) => {
    const values = rows
      .map(asRecord)
      .map((row) => row?.[key])
      .filter((value): value is number => typeof value === "number");
    return values.length > 0
      ? [{ label, quantity: values.reduce((total, value) => total + value, 0), unit, costUsd: null }]
      : [];
  });

  return {
    status: "online",
    items,
    note: "แสดง Workers requests และ KV reads จาก Cloudflare billing usage endpoint รุ่นเดิม (deprecated); ไม่มีข้อมูลค่าใช้จ่ายหรือโควตาแพ็กเกจในผลลัพธ์นี้",
  };
}

async function getSupabaseUsage(): Promise<UsageResult> {
  const token = process.env.SUPABASE_MANAGEMENT_API_TOKEN?.trim();
  const organization = process.env.SUPABASE_ORGANIZATION_SLUG?.trim();
  if (!token || !organization) {
    return {
      status: "not-configured",
      items: [],
      note: "ต้องมี Management API token สิทธิ์อ่าน usage และ Organization slug ก่อน",
    };
  }

  const headers = { Authorization: `Bearer ${token}` };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const catalogResponse = await fetch("https://api.supabase.com/v2/public/usage-meter-catalog", {
      headers,
      cache: "no-store",
      signal: controller.signal,
    });
    if (!catalogResponse.ok) {
      return { status: statusForResponse(catalogResponse.status), items: [], note: "อ่านรายการ usage ของ Supabase ไม่สำเร็จ" };
    }

    const catalogPayload = asRecord(await catalogResponse.json());
    const catalogRows = Array.isArray(catalogPayload?.data) ? catalogPayload.data : [];
    const wanted = new Set([
      "compute_hours", "replica_compute_hours", "branching_compute_hours", "active_compute_minutes",
      "database_size", "storage_size", "egress", "monthly_active_users", "function_invocations",
      "realtime_messages", "realtime_peak_connections",
    ]);
    const meters = catalogRows
      .map((value) => asRecord(value))
      .filter((row): row is Record<string, unknown> => row !== null && typeof row.id === "string" && wanted.has(row.id));

    const startAt = `${monthStart()}T00:00:00+00:00`;
    const endAt = `${today()}T23:59:59+00:00`;
    const results = await Promise.all(meters.map(async (meter): Promise<{ item: UsageItem | null; status: number }> => {
      const meterId = meter.id as string;
      const url = new URL(`https://api.supabase.com/v2/organizations/${encodeURIComponent(organization)}/usage/meters/${encodeURIComponent(meterId)}`);
      url.searchParams.set("start_at", startAt);
      url.searchParams.set("end_at", endAt);
      try {
        const response = await fetch(url, { headers, cache: "no-store", signal: controller.signal });
        if (!response.ok) return { item: null, status: response.status };
        const payload = asRecord(await response.json());
        const data = asRecord(payload?.data);
        const attributes = asRecord(data?.attributes);
        const summary = asRecord(attributes?.summary);
        const quantity = typeof summary?.quantity === "number" ? summary.quantity : null;
        const meterAttributes = asRecord(meter.attributes);
        if (quantity === null) return { item: null, status: 200 };
        return { item: {
            label: typeof meterAttributes?.display_name === "string" ? meterAttributes.display_name : meterId,
            quantity,
            unit: typeof meterAttributes?.display_unit === "string"
              ? meterAttributes.display_unit
              : typeof meterAttributes?.unit === "string" ? meterAttributes.unit : "หน่วย",
            costUsd: null,
          } satisfies UsageItem,
          status: 200,
        };
      } catch {
        return { item: null, status: 0 };
      }
    }));

    const items = results.flatMap((result) => result.item ? [result.item] : []);
    const failedStatuses = results.filter((result) => result.item === null).map((result) => result.status);
    const successCount = results.length - failedStatuses.length;
    if (items.length === 0 && meters.length === 0) {
      return { status: "unavailable", items: [], note: "แค็ตตาล็อก Supabase ไม่พบ meter ที่ระบบรองรับ" };
    }
    if (items.length === 0 && failedStatuses.length > 0) {
      if (failedStatuses.every((status) => status === 401)) {
        return { status: "invalid", items: [], note: "Supabase ปฏิเสธ token สำหรับ endpoint usage meter" };
      }
      if (failedStatuses.every((status) => status === 403)) {
        return { status: "restricted", items: [], note: "Supabase ปฏิเสธสิทธิ์อ่าน usage meter แม้อ่านแค็ตตาล็อกได้" };
      }
      if (failedStatuses.some((status) => status === 429)) {
        return { status: "unavailable", items: [], note: "Supabase จำกัดอัตราการอ่าน usage meter ชั่วคราว" };
      }
      return { status: "unavailable", items: [], note: "Supabase ไม่ส่งข้อมูล usage meter ที่อ่านได้; ตรวจ organization slug และสิทธิ์ของ token" };
    }

    return {
      status: "online",
      items,
      note: successCount < results.length
        ? "ยอดตาม usage meters ตั้งแต่ต้นรอบเดือน; บาง meter อ่านไม่ได้ API ยังอยู่ช่วง Alpha และไม่ได้ส่งโควตาแพ็กเกจมาด้วย"
        : "ยอดตาม usage meters ตั้งแต่ต้นรอบเดือน; API ยังอยู่ช่วง Alpha และไม่ได้ส่งโควตาแพ็กเกจมาด้วย",
    };
  } catch {
    return { status: "unavailable", items: [], note: "เชื่อมต่อข้อมูล usage ของ Supabase ไม่สำเร็จ" };
  } finally {
    clearTimeout(timeout);
  }
}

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
  const [openRouterStatus, thunderStatus, cloudflareUsage, supabaseUsage] = await Promise.all([
    checkConnection("https://openrouter.ai/api/v1/key", process.env.OPENROUTER_API_KEY),
    checkConnection("https://api.thunder.in.th/v1/me", process.env.THUNDER_API_KEY),
    getCloudflareUsage(),
    getSupabaseUsage(),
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
