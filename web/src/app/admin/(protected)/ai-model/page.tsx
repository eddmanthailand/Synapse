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
  model_id: string | null;
  backup_model_id: string | null;
  markup_multiplier: number | null;
  updated_at: string;
};

type Profile = {
  key: "owner_ai_admin" | "super_admin_ai_admin";
  title: string;
  billingTitle: string;
  billingDescription: string;
  hasMarkup: boolean;
};

const profiles: Profile[] = [
  {
    key: "owner_ai_admin",
    title: "AI ของ Owner",
    billingTitle: "คิดค่าบริการ Owner",
    billingDescription: "ต้นทุน × Markup · 1 เครดิต = 1 บาท",
    hasMarkup: true,
  },
  {
    key: "super_admin_ai_admin",
    title: "AI ของ Super Admin",
    billingTitle: "ค่าใช้จ่ายระบบ",
    billingDescription: "แยกจากเครดิตของ Owner",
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
  const [backupModelIds, setBackupModelIds] = useState<Record<string, string>>({});
  const [modelSearch, setModelSearch] = useState<Record<string, string>>({});
  const [markups, setMarkups] = useState<Record<string, string>>({});
  const [catalogAvailable, setCatalogAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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
          Object.values(saved)
            .filter((setting) => setting.model_id)
            .map((setting) => [setting.profile, setting.model_id as string]),
        ));
        setBackupModelIds(Object.fromEntries(
          Object.values(saved)
            .filter((setting) => setting.backup_model_id)
            .map((setting) => [setting.profile, setting.backup_model_id as string]),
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

  async function refreshModels() {
    if (refreshing) return;

    setRefreshing(true);
    setPageError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/ai-model", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "ดึงรายการโมเดลไม่สำเร็จ");
      if (payload.catalogAvailable !== true || !Array.isArray(payload.models)) {
        throw new Error("ดึงรายการโมเดลจาก OpenRouter ไม่สำเร็จ");
      }

      setModels(payload.models as Model[]);
      setCatalogAvailable(true);
      setNotice(`อัปเดตรายการโมเดลแล้ว ${payload.models.length.toLocaleString("th-TH")} รายการ`);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "ดึงรายการโมเดลไม่สำเร็จ");
    } finally {
      setRefreshing(false);
    }
  }

  async function saveProfile(profile: Profile) {
    const modelId = modelIds[profile.key];
    const backupModelId = backupModelIds[profile.key] || null;
    const markupText = markups[profile.key]?.trim() ?? "";
    const markupMultiplier = profile.hasMarkup && markupText !== ""
      ? Number(markupText)
      : null;

    if (!modelId && (!profile.hasMarkup || markupMultiplier === null)) {
      setPageError("เลือกโมเดลหรือกรอก Markup ก่อนบันทึกค่ะ");
      return;
    }
    if (backupModelId && !modelId) {
      setPageError("เลือกโมเดลหลักก่อนตั้งค่าโมเดลสำรองค่ะ");
      return;
    }
    if (backupModelId === modelId) {
      setPageError("โมเดลสำรองต้องไม่ซ้ำกับโมเดลหลักค่ะ");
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
        body: JSON.stringify({ profile: profile.key, modelId, backupModelId, markupMultiplier }),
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
          <p className="eyebrow dark-eyebrow">ตั้งค่า AI</p>
          <h1>AI Model</h1>
        </div>
        <div className="ai-model-heading-actions">
          <button
            className="ai-model-refresh-button"
            disabled={loading || refreshing}
            onClick={() => void refreshModels()}
            type="button"
          >
            {refreshing ? "กำลังดึงรายการ…" : "ดึงรายการโมเดล"}
          </button>
          <span className={`ai-model-preview-pill${catalogAvailable ? " is-online" : ""}`}>
            <span aria-hidden="true" />{catalogAvailable ? "ออนไลน์" : "กำลังโหลด"}
          </span>
        </div>
      </header>

      {pageError && <div className="ai-model-message is-error" role="alert">{pageError}</div>}
      {notice && <div className="ai-model-message is-success" role="status">{notice}</div>}
      {loading && <div className="ai-model-loading" role="status">กำลังโหลดรายการโมเดลและการตั้งค่า…</div>}

      <div className="ai-model-profiles">
        {profiles.map((profile) => {
          const selectedModel = modelsById.get(modelIds[profile.key] ?? "");
          const saved = settings[profile.key];
          const isReady = Boolean(saved?.model_id) &&
            (!profile.hasMarkup || saved?.markup_multiplier !== null);
          const hasMarkupDraft = profile.hasMarkup &&
            (markups[profile.key]?.trim() ?? "") !== "";
          const search = modelSearch[profile.key]?.trim().toLocaleLowerCase() ?? "";
          const matchingModels = search
            ? models.filter((model) =>
                `${model.name} ${model.id}`.toLocaleLowerCase().includes(search),
              )
            : models;
          const primaryModels = matchingModels.filter(
            (model) => model.id !== backupModelIds[profile.key],
          );
          const backupModels = matchingModels.filter(
            (model) => model.id !== modelIds[profile.key],
          );

          return (
            <article className={`ai-model-profile ai-model-profile-${profile.key}`} key={profile.key}>
              <header className="ai-model-profile-heading">
                <h2>{profile.title}</h2>
                <span className={`ai-model-status${isReady ? " is-ready" : ""}`}>
                  {isReady ? "บันทึกแล้ว" : "ยังตั้งค่าไม่ครบ"}
                </span>
              </header>

              <label className="ai-model-field">
                <span>โมเดล</span>
                <input
                  aria-label={`ค้นหาโมเดลของ ${profile.title}`}
                  autoComplete="off"
                  className="ai-model-search"
                  disabled={loading || !catalogAvailable}
                  onChange={(event) => setModelSearch((current) => ({
                    ...current,
                    [profile.key]: event.target.value,
                  }))}
                  placeholder="ค้นหาชื่อโมเดล"
                  type="search"
                  value={modelSearch[profile.key] ?? ""}
                />
                <select
                  aria-label={`เลือกโมเดลสำหรับ ${profile.title}`}
                  value={modelIds[profile.key] ?? ""}
                  onChange={(event) => {
                    setModelIds((current) => ({ ...current, [profile.key]: event.target.value }));
                    if (event.target.value === backupModelIds[profile.key]) {
                      setBackupModelIds((current) => ({ ...current, [profile.key]: "" }));
                    }
                  }}
                  disabled={loading || !catalogAvailable}
                >
                  <option value="">โมเดลหลัก</option>
                  {primaryModels.map((model) => (
                    <option key={model.id} value={model.id}>{model.name} · {model.id}</option>
                  ))}
                </select>
                <select
                  aria-label={`เลือกโมเดลสำรองของ ${profile.title}`}
                  value={backupModelIds[profile.key] ?? ""}
                  onChange={(event) => setBackupModelIds((current) => ({
                    ...current,
                    [profile.key]: event.target.value,
                  }))}
                  disabled={loading || !catalogAvailable}
                >
                  <option value="">โมเดลสำรอง (ถ้ามี)</option>
                  {backupModels.map((model) => (
                    <option key={model.id} value={model.id}>{model.name} · {model.id}</option>
                  ))}
                </select>
              </label>

              {search && matchingModels.length === 0 && (
                <p className="ai-model-no-results">ไม่พบโมเดลที่ค้นหา</p>
              )}

              {selectedModel && (
                <div className="ai-model-details">
                  <div><span>บริบท</span><strong>{formatContext(selectedModel.contextLength)}</strong></div>
                  <div><span>Input / 1M tokens</span><strong>{formatTokenPrice(selectedModel.promptPrice)}</strong></div>
                  <div><span>Output / 1M tokens</span><strong>{formatTokenPrice(selectedModel.completionPrice)}</strong></div>
                </div>
              )}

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
                  disabled={
                    loading ||
                    busyProfile !== null ||
                    (Boolean(modelIds[profile.key]) && !catalogAvailable) ||
                    (!modelIds[profile.key] && !hasMarkupDraft)
                  }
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
