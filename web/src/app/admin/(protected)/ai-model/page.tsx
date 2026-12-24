"use client";

import {voiceModels,ownerVoiceProfile} from "@/lib/owner-voice-pilot";
import type { ImageModel,ImageEndpoint } from "@/lib/ai/image-model-catalog";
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
  key: "owner_ai_admin" | "super_admin_ai_admin" | "owner_image_generation" | "super_admin_image_generation" | "owner_voice_realtime";
  image?:boolean;
  voice?:boolean;
  title: string;
  billingTitle: string;
  billingDescription: string;
  hasMarkup: boolean;
};

const profiles: Profile[] = [
  {key:ownerVoiceProfile,title:"Voice · คุยสดของ Owner",billingTitle:"เครดิต Voice ของ Owner",billingDescription:"ต้นทุนเสียงจริง × Markup Voice (แยกจากแชตและสร้างภาพ) · 1 เครดิต = 1 บาท",hasMarkup:true,voice:true},
  {
    key: "owner_ai_admin",
    title: "AI สนทนาของ Owner",
    billingTitle: "คิดค่าบริการ Owner",
    billingDescription: "ต้นทุน × Markup · 1 เครดิต = 1 บาท",
    hasMarkup: true,
  },
  {
    key: "super_admin_ai_admin",
    title: "AI สนทนาของ Super Admin",
    billingTitle: "ค่าใช้จ่ายระบบ",
    billingDescription: "แยกจากเครดิตของ Owner",
    hasMarkup: false,
  },
  {key:"owner_image_generation",title:"AI สร้างภาพของ Owner",billingTitle:"เครดิตสร้างภาพของ Owner",billingDescription:"เฉพาะ AI ผู้ช่วย · ต้นทุนจริง × Markup ภาพ · 1 เครดิต = 1 บาท",hasMarkup:true,image:true},
  {key:"super_admin_image_generation",title:"AI สร้างภาพของ Super Admin",billingTitle:"ต้นทุนสร้างภาพของระบบ",billingDescription:"แยกจากเครดิตของ Owner",hasMarkup:false,image:true},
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

function ImagePricing({id,title}:{id:string;title:string}){
 const [result,setResult]=useState<ImageEndpoint[]|null>(null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{let active=true;setResult(null);setFailed(false);
  void fetch("/api/admin/ai-model?imageModelId="+encodeURIComponent(id),{cache:"no-store"}).then(async r=>{
   if(!r.ok)throw Error("price unavailable");const p=await r.json();if(active)setResult(p.endpoints);
  }).catch(()=>{if(active)setFailed(true)});return()=>{active=false};
 },[id]);
 return <div className="ai-model-details"><strong className="ai-model-details-title">{title}</strong>
 {failed?<p>ตรวจราคาจริงไม่ได้ กรุณาลองใหม่</p>:!result?<p>กำลังโหลดราคาจากผู้ให้บริการ…</p>:result.length===0?<p>ไม่พบราคา</p>:result.map((e,i)=><section key={e.provider+"-"+i}><strong>{e.provider}</strong>
 {e.pricing.length?e.pricing.map((p,j)=><div key={j}><span>{p.billable} {p.qualifiers}</span><strong>{"$"}{p.costUsd.toLocaleString("en-US",{maximumFractionDigits:20})} / {p.unit}</strong></div>):<p>ไม่ระบุราคา</p>}
 {e.capabilities.length>0&&<small>{e.capabilities.join(" · ")}</small>}</section>)}
 <small>อัตรา USD ตามหน่วยจริงของผู้ให้บริการ ไม่ใช่ค่าประมาณต่อภาพ</small></div>
}

export default function AdminAiModelPage() {
  const [models, setModels] = useState<Model[]>([]);
  const [imageModels,setImageModels]=useState<ImageModel[]>([]);
  const [imageCatalogAvailable,setImageCatalogAvailable]=useState(false);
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
        setImageModels(payload.imageModels??[]);setImageCatalogAvailable(payload.imageCatalogAvailable===true);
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

    function assistantChanged(e:Event){
      const saved=(e as CustomEvent<Setting>).detail;if(!saved||!profiles.some(p=>p.key===saved.profile))return;
      setSettings(c=>({...c,[saved.profile]:saved}));
      setModelIds(c=>({...c,[saved.profile]:saved.model_id??""}));
      setBackupModelIds(c=>({...c,[saved.profile]:saved.backup_model_id??""}));
      setMarkups(c=>({...c,[saved.profile]:saved.markup_multiplier===null?"":String(saved.markup_multiplier)}));
      setNotice("อัปเดตค่าที่ AI ผู้ช่วยบันทึกแล้ว");
    }
    void loadSettings();
    window.addEventListener("synapse-admin-model-changed",assistantChanged);
    return () => { active = false;window.removeEventListener("synapse-admin-model-changed",assistantChanged); };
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
      if ((!payload.catalogAvailable&&!payload.imageCatalogAvailable)||!Array.isArray(payload.models)) {
        throw new Error("ดึงรายการโมเดลจาก OpenRouter ไม่สำเร็จ");
      }

      setModels(payload.models as Model[]);
        setImageModels(payload.imageModels??[]);setImageCatalogAvailable(payload.imageCatalogAvailable===true);
      setCatalogAvailable(payload.catalogAvailable===true);
      setNotice(`โมเดลสนทนา ${payload.models.length} รายการ · โมเดลสร้างภาพ ${payload.imageModels?.length??0} รายการ`);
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
        body: JSON.stringify({ profile: profile.key, modelId, backupModelId, markupMultiplier,expectedUpdatedAt:settings[profile.key]?.updated_at??null }),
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
          const profileModels=profile.voice?voiceModels:profile.image?imageModels:models;
          const available=profile.voice?true:profile.image?imageCatalogAvailable:catalogAvailable;
          const assigned=profile.voice?voiceModels.find(m=>m.id===modelIds[profile.key]):profile.image?imageModels.find(m=>m.id===modelIds[profile.key]):modelsById.get(modelIds[profile.key]??"");
          const assignedBackup=profile.image?imageModels.find(m=>m.id===backupModelIds[profile.key]):modelsById.get(backupModelIds[profile.key]??"");
          const selectedModel = !profile.image&&!profile.voice?modelsById.get(modelIds[profile.key] ?? ""):undefined;
          const selectedBackupModel = !profile.image&&!profile.voice?modelsById.get(backupModelIds[profile.key] ?? ""):undefined;
          const saved = settings[profile.key];
          const isReady = Boolean(saved?.model_id) &&
            (!profile.hasMarkup || saved?.markup_multiplier !== null);
          const hasMarkupDraft = profile.hasMarkup &&
            (markups[profile.key]?.trim() ?? "") !== "";
          const search = modelSearch[profile.key]?.trim().toLocaleLowerCase() ?? "";
          const matchingModels = search
            ? profileModels.filter((model) =>
                `${model.name} ${model.id}`.toLocaleLowerCase().includes(search),
              ).slice(0, 12)
            : [];

          return (
            <article className={`ai-model-profile ai-model-profile-${profile.key}`} key={profile.key}>
              <header className="ai-model-profile-heading">
                <h2>{profile.title}</h2>
                <span className={`ai-model-status${isReady ? " is-ready" : ""}`}>
                  {isReady ? "บันทึกแล้ว" : "ยังตั้งค่าไม่ครบ"}
                </span>
              </header>

              {profile.voice&&<div className="ai-model-details"><strong>OpenRouter Realtime API (Alpha)</strong><p>เลือก GPT Realtime 2.1 Mini เท่านั้น · ยังไม่เปิดคุยสดจนกว่าระบบควบคุมเครดิตพร้อม · ไม่ใช้ Chat Completions</p><button type="button" onClick={()=>{setModelIds(c=>({...c,[profile.key]:voiceModels[0].id}));setBackupModelIds(c=>({...c,[profile.key]:""}));}}>เลือก GPT Realtime 2.1 Mini</button></div>}
              {!profile.voice&&<div className="ai-model-field ai-model-search-field">
                <label htmlFor={`model-search-${profile.key}`}>ค้นหาโมเดล</label>
                <input
                  id={`model-search-${profile.key}`}
                  aria-label={`ค้นหาโมเดลของ ${profile.title}`}
                  autoComplete="off"
                  className="ai-model-search"
                  disabled={loading || !available}
                  onChange={(event) => setModelSearch((current) => ({
                    ...current,
                    [profile.key]: event.target.value,
                  }))}
                  placeholder="ค้นหาชื่อโมเดล"
                  type="search"
                  value={modelSearch[profile.key] ?? ""}
                />
                {search && (
                  <div className="ai-model-search-results" role="list" aria-label="ผลการค้นหาโมเดล">
                    {matchingModels.length > 0 ? matchingModels.map((model) => {
                      const isPrimary = model.id === modelIds[profile.key];
                      const isBackup = model.id === backupModelIds[profile.key];

                      return (
                        <div className="ai-model-search-result" key={model.id} role="listitem">
                          <div className="ai-model-result-name">
                            <strong>{model.name}</strong>
                            <small>{model.id}</small>
                          </div>
                          <div className="ai-model-result-actions">
                            <button
                              aria-pressed={isPrimary}
                              className={isPrimary ? "is-selected" : ""}
                              onClick={() => {
                                setModelIds((current) => ({ ...current, [profile.key]: model.id }));
                                if (isBackup) {
                                  setBackupModelIds((current) => ({ ...current, [profile.key]: "" }));
                                }
                              }}
                              type="button"
                            >
                              {isPrimary ? "หลัก ✓" : "หลัก"}
                            </button>
                            <button
                              aria-pressed={isBackup}
                              className={isBackup ? "is-selected" : ""}
                              disabled={isPrimary}
                              onClick={() => setBackupModelIds((current) => ({ ...current, [profile.key]: model.id }))}
                              type="button"
                            >
                              {isBackup ? "สำรอง ✓" : "สำรอง"}
                            </button>
                          </div>
                        </div>
                      );
                    }) : <p className="ai-model-no-results">ไม่พบโมเดลที่ค้นหา</p>}
                    {profileModels.filter((model) =>
                      `${model.name} ${model.id}`.toLocaleLowerCase().includes(search),
                    ).length > 12 && <p className="ai-model-result-limit">แสดง 12 รายการแรก พิมพ์เพิ่มเพื่อกรองให้แคบลง</p>}
                  </div>
                )}
              </div>

              }
              <div className="ai-model-assigned-list">
                <div className="ai-model-assigned-item">
                  <span>โมเดลหลัก</span>
                  <strong>{assigned?.name ?? (modelIds[profile.key]||"ยังไม่ได้เลือก")}</strong>
                  {!profile.voice&&modelIds[profile.key] && (
                    <button
                      aria-label={`ล้างโมเดลหลักของ ${profile.title}`}
                      onClick={() => {
                        setModelIds((current) => ({ ...current, [profile.key]: "" }));
                        setBackupModelIds((current) => ({ ...current, [profile.key]: "" }));
                      }}
                      type="button"
                    >ล้าง</button>
                  )}
                </div>
                <div className="ai-model-assigned-item" hidden={profile.voice}>
                  <span>โมเดลสำรอง</span>
                  <strong>{assignedBackup?.name ?? (backupModelIds[profile.key]||"ยังไม่ได้เลือก")}</strong>
                  {backupModelIds[profile.key] && (
                    <button
                      aria-label={`ล้างโมเดลสำรองของ ${profile.title}`}
                      onClick={() => setBackupModelIds((current) => ({ ...current, [profile.key]: "" }))}
                      type="button"
                    >ล้าง</button>
                  )}
                </div>
              </div>

              {!available&&<p>รายการโมเดลส่วนนี้ไม่พร้อมใช้งาน</p>}
              {profile.image&&modelIds[profile.key]&&<ImagePricing key={modelIds[profile.key]} id={modelIds[profile.key]} title="รายละเอียดและราคาโมเดลหลัก"/>}
              {profile.image&&backupModelIds[profile.key]&&<ImagePricing key={backupModelIds[profile.key]} id={backupModelIds[profile.key]} title="รายละเอียดและราคาโมเดลสำรอง"/>}
              {selectedModel && (
                <div className="ai-model-details">
                  <strong className="ai-model-details-title">รายละเอียดโมเดลหลัก</strong>
                  <div><span>บริบท</span><strong>{formatContext(selectedModel.contextLength)}</strong></div>
                  <div><span>Input / 1M tokens</span><strong>{formatTokenPrice(selectedModel.promptPrice)}</strong></div>
                  <div><span>Output / 1M tokens</span><strong>{formatTokenPrice(selectedModel.completionPrice)}</strong></div>
                </div>
              )}
              {selectedBackupModel && (
                <div className="ai-model-details is-backup">
                  <strong className="ai-model-details-title">รายละเอียดโมเดลสำรอง</strong>
                  <div><span>บริบท</span><strong>{formatContext(selectedBackupModel.contextLength)}</strong></div>
                  <div><span>Input / 1M tokens</span><strong>{formatTokenPrice(selectedBackupModel.promptPrice)}</strong></div>
                  <div><span>Output / 1M tokens</span><strong>{formatTokenPrice(selectedBackupModel.completionPrice)}</strong></div>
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
                    (Boolean(modelIds[profile.key]) && !available) ||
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
