"use client";

import { useEffect, useMemo, useState } from "react";

type Model = {
  id: string;
  name: string;
  contextLength: number | null;
  promptPrice: string | null;
  completionPrice: string | null;
};

type Setting = {
  profile: string;
  model_id: string;
  markup_multiplier: number | null;
  updated_at: string;
};

type Profile = {
  key: "owner_ai_admin" | "super_admin_ai_admin";
  number: string;
  eyebrow: string;
  title: string;
  description: string;
  billingTitle: string;
  billingDescription: string;
  features: string[];
  hasMarkup: boolean;
};

const profiles: Profile[] = [
  {
    key: "owner_ai_admin",
    number: "01",
    eyebrow: "OWNER CUSTOMER EXPERIENCE",
    title: "AI Admin ของ Owner",
    description:
      "ตอบคำถามลูกค้าบน Landing Page โดยใช้ข้อมูลของ Owner และเครื่องมือที่จำกัดอยู่ในธุรกิจนั้น",
    billingTitle: "คิดราคาขายให้ Owner",
    billingDescription: "ต้นทุน OpenRouter × ตัวคูณ Markup · 1 เครดิต = 1 บาท",
    features: ["รับภาพ", "Tool Calling", "ข้อมูลแยกตาม Owner"],
    hasMarkup: true,
  },
  {
    key: "super_admin_ai_admin",
    number: "02",
    eyebrow: "PLATFORM OPERATIONS",
    title: "AI Admin ของ Super Admin",
    description:
      "ใช้ภายในระบบ Super Admin โดยแยกข้อมูลและเครื่องมือออกจากพื้นที่ของ Owner",
    billingTitle: "ต้นทุนของแพลตฟอร์ม",
    billingDescription: "บันทึกแยกจากเครดิต Owner ไม่คิดค่าบริการไปยังธุรกิจของ Owner",
    features: ["รับภาพ", "Tool Calling", "ข้อมูลระดับแพลตฟอร์ม"],
    hasMarkup: false,
  },
];

function formatTokenPrice(price: string | null) {
  if (price === null) return "ไม่ระบุ";
  const amount = Number(price) * 1_000_000;
  if (!Number.isFinite(amount)) return "ไม่ระบุ";
  return `$${amount.toLocaleString("en-US", { maximumFractionDigits: 4 })} / 1M`;
}

function formatContext(contextLength: number | null) {
  return contextLength === null
    ? "ไม่ระบุ"
    : `${contextLength.toLocaleString("en-US")} tokens`;
}

export default function AdminAiModelPage() {
  const [models, setModels] = useState<Model[]>([]);
  const [settings, setSettings] = useState<Record<string, Setting>>({});
  const [modelIds, setModelIds] = useState<Record<string, string>>({});
  const [markups, setMarkups] = useState<Record<string, string>>({});
  const [catalogAvailable, setCatalogAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyProfile, setBusyProfile] = useState<string | null>(null);
  const [pageError, setPageError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      try {
        const response = await fetch("/api/admin/ai-model", { cache: "no-store" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "โหลดข้อมูลไม่สำเร็จ");
        if (!active) return;

        const saved = Object.fromEntries(
          (payload.settings as Setting[]).map((setting) => [setting.profile, setting]),
        );
        setModels(payload.models as Model[]);
        setSettings(saved);
        setModelIds(Object.fromEntries(
          Object.values(saved).map((setting) => [setting.profile, setting.model_id]),
        ));
        setMarkups(Object.fromEntries(
          Object.values(saved)
            .filter((setting) => setting.markup_multiplier !== null)
            .map((setting) => [setting.profile, String(setting.markup_multiplier)]),
        ));
        setCatalogAvailable(payload.catalogAvailable === true);
        if (!payload.catalogAvailable) {
          setPageError("โหลดรายการโมเดลจาก OpenRouter ไม่สำเร็จ ตรวจสถานะการเชื่อมต่อแล้วลองใหม่ค่ะ");
        }
      } catch (error) {
        if (active) {
          setPageError(error instanceof Error ? error.message : "โหลดข้อมูลไม่สำเร็จ");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadSettings();
    return () => { active = false; };
  }, []);

  const modelsById = useMemo(
    () => new Map(models.map((model) => [model.id, model])),
    [models],
  );

  async function saveProfile(profile: Profile) {
    const modelId = modelIds[profile.key];
    const markupText = markups[profile.key]?.trim() ?? "";
    const markupMultiplier = profile.hasMarkup && markupText !== ""
      ? Number(markupText)
      : null;

    if (!modelId) {
      setPageError("เลือกโมเดลก่อนบันทึกค่ะ");
      return;
    }
    if (profile.hasMarkup && markupMultiplier !== null && (!Number.isFinite(markupMultiplier) || markupMultiplier < 1)) {
      setPageError("ตัวคูณ Markup ต้องไม่น้อยกว่า 1.00× ค่ะ");
      return;
    }

    setBusyProfile(profile.key);
    setPageError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/ai-model", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: profile.key, modelId, markupMultiplier }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "บันทึกการตั้งค่าไม่สำเร็จ");

      const saved = payload.setting as Setting;
      setSettings((current) => ({ ...current, [saved.profile]: saved }));
      setNotice(`บันทึก ${profile.title} แล้วค่ะ`);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "บันทึกการตั้งค่าไม่สำเร็จ");
    } finally {
      setBusyProfile(null);
    }
  }

  return (
    <section className="ai-model-page">
      <header className="ai-model-heading">
        <div>
          <p className="eyebrow dark-eyebrow">SUPER ADMIN · AI CONFIGURATION</p>
          <h1>AI Model</h1>
          <p>เลือกโมเดลจริงและบันทึกการตั้งค่าแยกตามบทบาท</p>
        </div>
        <span className={`ai-model-preview-pill${catalogAvailable ? " is-online" : ""}`}>
          <span aria-hidden="true" />{catalogAvailable ? "OpenRouter เชื่อมต่อแล้ว" : "กำลังโหลดรายการ"}
        </span>
      </header>

      <div className="ai-model-capability-strip" aria-label="เกณฑ์รายการโมเดล">
        <div>
          <span className="ai-model-capability-check" aria-hidden="true">✓</span>
          <span><strong>รับภาพ</strong><small>กรองจาก input modalities</small></span>
        </div>
        <div>
          <span className="ai-model-capability-check" aria-hidden="true">✓</span>
          <span><strong>Tool Calling</strong><small>กรองจาก supported parameters</small></span>
        </div>
        <div>
          <span className="ai-model-capability-check is-muted" aria-hidden="true">↗</span>
          <span><strong>การเข้าถึงข้อมูล</strong><small>ผ่านเครื่องมือที่กำหนดสิทธิ์ไว้</small></span>
        </div>
      </div>

      {pageError && <div className="ai-model-message is-error" role="alert">{pageError}</div>}
      {notice && <div className="ai-model-message is-success" role="status">{notice}</div>}
      {loading && <div className="ai-model-loading" role="status">กำลังโหลดรายการโมเดลและการตั้งค่า…</div>}

      <div className="ai-model-profiles">
        {profiles.map((profile) => {
          const selectedModel = modelsById.get(modelIds[profile.key] ?? "");
          const saved = settings[profile.key];
          const isReady = Boolean(saved?.model_id) &&
            (!profile.hasMarkup || saved?.markup_multiplier !== null);

          return (
            <article className={`ai-model-profile ai-model-profile-${profile.key}`} key={profile.key}>
              <header className="ai-model-profile-heading">
                <div className="ai-model-profile-number">{profile.number}</div>
                <div>
                  <p className="ai-model-profile-eyebrow">{profile.eyebrow}</p>
                  <h2>{profile.title}</h2>
                </div>
                <span className={`ai-model-status${isReady ? " is-ready" : ""}`}>
                  {isReady ? "บันทึกแล้ว" : "ยังตั้งค่าไม่ครบ"}
                </span>
              </header>
              <p className="ai-model-profile-description">{profile.description}</p>

              <label className="ai-model-field">
                <span>โมเดล OpenRouter</span>
                <select
                  value={modelIds[profile.key] ?? ""}
                  onChange={(event) => setModelIds((current) => ({ ...current, [profile.key]: event.target.value }))}
                  disabled={loading || !catalogAvailable}
                >
                  <option value="">เลือกโมเดลที่รับภาพและเรียกเครื่องมือได้</option>
                  {models.map((model) => (
                    <option key={model.id} value={model.id}>{model.name} · {model.id}</option>
                  ))}
                </select>
                <small>รายการมาจาก OpenRouter และกรองตามความสามารถที่ต้องการ</small>
              </label>

              {selectedModel && (
                <div className="ai-model-details">
                  <div><span>บริบท</span><strong>{formatContext(selectedModel.contextLength)}</strong></div>
                  <div><span>Input / 1M tokens</span><strong>{formatTokenPrice(selectedModel.promptPrice)}</strong></div>
                  <div><span>Output / 1M tokens</span><strong>{formatTokenPrice(selectedModel.completionPrice)}</strong></div>
                </div>
              )}

              <div className="ai-model-feature-list">
                {profile.features.map((feature) => (
                  <span key={feature}><i aria-hidden="true">✓</i>{feature}</span>
                ))}
              </div>

              {profile.hasMarkup && (
                <label className="ai-model-field ai-model-markup-field">
                  <span>ตัวคูณ Markup สำหรับเครดิต Owner</span>
                  <div className="ai-model-markup-input">
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="เช่น 1.50"
                      value={markups[profile.key] ?? ""}
                      onChange={(event) => setMarkups((current) => ({ ...current, [profile.key]: event.target.value }))}
                    />
                    <span>×</span>
                  </div>
                  <small>1.00× คือคิดเท่าต้นทุน · 1.50× คือบวกเพิ่ม 50%</small>
                </label>
              )}

              <div className="ai-model-billing-note">
                <span className="ai-model-billing-icon" aria-hidden="true">฿</span>
                <div><strong>{profile.billingTitle}</strong><p>{profile.billingDescription}</p></div>
              </div>

              <div className="ai-model-save-row">
                {saved && <small>อัปเดต {new Date(saved.updated_at).toLocaleString("th-TH")}</small>}
                <button
                  className="ai-model-save-button"
                  disabled={loading || !catalogAvailable || !modelIds[profile.key] || busyProfile !== null}
                  onClick={() => void saveProfile(profile)}
                  type="button"
                >
                  {busyProfile === profile.key ? "กำลังบันทึก…" : "บันทึกการตั้งค่า"}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <footer className="ai-model-footer">
        <p>การบันทึกโมเดลและ Markup ใช้งานได้จริง ส่วนการเรียก AI และหักเครดิตจะเชื่อมในขั้นถัดไป</p>
      </footer>
    </section>
  );
}
