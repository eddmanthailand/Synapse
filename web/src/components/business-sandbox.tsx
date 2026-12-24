"use client";

import { useEffect, useState, useRef, type MouseEvent } from "react";
import {useConfirmAction} from "@/components/confirm-action";
import { sandboxApiUrl } from "@/lib/business-template-sandbox";
import BusinessBrandFields from "@/components/business-brand-fields";
import BusinessLogoField from "@/components/business-logo-field";
import { parseLogoAsset, type PreparedLogo } from "@/lib/business-logo";
import { parseAnnualHolidays } from "@/lib/business-holidays";
import BusinessAvailabilityCard from "@/components/business-availability-card";
import BusinessHoursFields from "@/components/business-hours-fields";
import { hoursError, parseBusinessHours } from "@/lib/business-hours";
import BusinessContactFields from "@/components/business-contact-fields";
import { contactFields, contactLink } from "@/lib/business-contact";
import BusinessPinPicker from "@/components/business-pin-picker";
import { businessPinHref, businessLocationFields, parseBusinessLocation, type BusinessLocation } from "@/lib/business-pin";

import {useOwnerAssistantBridge} from "@/lib/owner-assistant-bridge";
import {makeAssistantFields,profileLabels} from "@/lib/owner-assistant-context";
import {shopResponseOptions,shopResponseKeys,validShopResponseSetting,allowsPreliminaryEstimates} from "@/lib/ai/shop-response-settings";
import {brandFieldKeys} from "@/lib/business-brand";

const sections = [
  { title: "ข้อมูลพื้นฐาน", fields: [["name", "ชื่อร้าน / แบรนด์ที่ลูกค้าเห็น"], ["legal_name", "ชื่อบริษัทตามกฎหมาย (ไม่บังคับ)"], ["type", "ลักษณะงานรับสั่งทำ"], ["contact", "รายละเอียดติดต่อเพิ่มเติม (ไม่บังคับ)"], ["hours", "หมายเหตุเวลาให้บริการหน้าร้าน (ไม่บังคับ)"], ["physical_address", "ที่อยู่จริงของธุรกิจ"], ["service_area", "พื้นที่ให้บริการ / จัดส่ง"], ["location", "ข้อมูลที่ตั้งและพื้นที่เดิม (ถ้ามี)"]] },
  { title: "แบรนด์และเรื่องราว", fields: [["story", "เรื่องราว วิสัยทัศน์ และพันธกิจ"], ["brand", "จุดเด่นและกลุ่มลูกค้า"]] },
  { title: "", fields: [] }, // Former section-2; keep other deep links.
  { title: "ขั้นตอนการทำงาน", fields: [["workflow", "ขั้นตอนบริการและสิ่งที่ลูกค้าต้องเตรียม"]] },
  { title: "ผลงานและความน่าเชื่อถือ", fields: [["proof", "ผลงาน ประสบการณ์ และใบรับรอง"]] },
  { title: "รูปภาพและไฟล์", fields: [["files", "รายละเอียดสื่อและเอกสารธุรกิจ"]] },
  { title: "การรับลูกค้า", fields: [["intake", "ข้อมูลที่ต้องสอบถามลูกค้า"], ["ai_rules", "บันทึกแนวทางการตอบและส่งต่อ (ให้ AI ผู้ช่วยตรวจและแนะนำ)"], ...shopResponseKeys.map(k=>[k,shopResponseOptions[k].label])] },
  { title: "ความเป็นส่วนตัว", fields: [["privacy", "การเก็บและใช้ข้อมูล"]] },
];

export default function BusinessSandbox() {
  const confirm=useConfirmAction();
  const [version,setVersion]=useState<string|null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("กำลังโหลดข้อมูลทดสอบ…");
  const [ready, setReady] = useState(false);
  const [showLegacyLocation, setShowLegacyLocation] = useState(false);
  const [showLegacyBrand, setShowLegacyBrand] = useState(false);
  const [saving, setSaving] = useState(false);
  const [logoDraft, setLogoDraft] = useState<PreparedLogo | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [selected, setSelected] = useState(0);
  const [pinPickerOpen, setPinPickerOpen] = useState(false);
  const [assistantMapSearch,setAssistantMapSearch]=useState("");
  const section=sections[selected]??sections[0];
  const sectionKeys=[...section.fields.map(f=>f[0]),...(selected===0?contactFields.map(f=>f.key):[]),...(selected===1?brandFieldKeys:[])];
  useOwnerAssistantBridge(ready&&!saving?{kind:"profile",target:"profile-"+selected,title:section.title,fields:makeAssistantFields("profile",values,sectionKeys),notes:JSON.stringify(Object.fromEntries(Object.keys(profileLabels).filter(k=>!sectionKeys.includes(k)&&values[k]).map(k=>[k,values[k].slice(0,250)]))).slice(0,3500)}:null,patch=>{setValues(v=>({...v,...patch}));setStatus("AI เติมร่างแล้ว กรุณาตรวจและกดบันทึกข้อมูล");});
  const pin = parseBusinessLocation(values);
  function setPin(next: BusinessLocation | null) {
    setValues(current => ({ ...current, ...businessLocationFields(next) }));
    setStatus("มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก");
    setPinPickerOpen(false);setAssistantMapSearch("");
  }
  function selectSection(index:number,updateHistory=true) {
    setSelected(index);
    const hash="#section-"+index;
    if(updateHistory&&window.location.hash!==hash)window.history.pushState(null,"",hash);
    window.scrollTo({top:0,behavior:"instant"});
  }
  function onSectionLink(event:MouseEvent<HTMLAnchorElement>,index:number){
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
    event.preventDefault();
    selectSection(index);
  }
  useEffect(() => {
    const syncSection = () => {
      const match = /^#section-(\d+)$/.exec(window.location.hash);
      const index = match ? Number(match[1]) : 0;
      setSelected(index === 2 ? 0 : index >= 0 && index < sections.length ? index : 0);
      window.scrollTo({top:0,behavior:"instant"});
    };
    syncSection();
    window.addEventListener("hashchange", syncSection);
    window.addEventListener("popstate", syncSection);
    return () => {window.removeEventListener("hashchange", syncSection);window.removeEventListener("popstate", syncSection);};
  }, []);
  useEffect(() => {
    let active = true;
    fetch(sandboxApiUrl(), { cache: "no-store" }).then(async (res) => {
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      if (active) { setValues(body.data); setVersion(body.updatedAt??null); setShowLegacyLocation(!!body.data?.location?.trim()); setShowLegacyBrand(!!(body.data?.story?.trim() || body.data?.brand?.trim())); setReady(true); if (new URLSearchParams(window.location.search).get("map") === "1") { setSelected(0);try{const q=sessionStorage.getItem("synapse-map-query");sessionStorage.removeItem("synapse-map-query");if(q)setAssistantMapSearch(q);}catch{} setPinPickerOpen(true); } setStatus(body.updatedAt ? "โหลดข้อมูลที่บันทึกแล้ว" : "ยังไม่มีข้อมูลที่บันทึก"); }
    }).catch(() => { if (active) setStatus("โหลดข้อมูลไม่ได้ กรุณาลองใหม่"); });
    return () => { active = false; };
  }, []);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (logoBusy) return;
    const invalid = contactFields.find(field => values[field.key]?.trim() && !contactLink(field.key, values[field.key]));
    if (invalid) { selectSection(0); setStatus(`กรุณาตรวจสอบ ${invalid.label}`); return; }
    if (!parseAnnualHolidays(values.holiday_calendar ?? "")) { selectSection(0); setStatus("กรุณาตรวจสอบปฏิทินวันหยุด"); return; }
    if (!parseBusinessHours(values.hours_weekly ?? "")) { selectSection(0); setStatus(hoursError); return; }
    setSaving(true); setStatus("กำลังบันทึก…");
    try {
      const payload={...values, remove_logo: removeLogo,expectedUpdatedAt:version};
      let res: Response;
      if(logoDraft) {
        const body=new FormData();
        body.set("values", JSON.stringify(payload));
        body.set("original",logoDraft.original);
        body.set("small",logoDraft.small,"small.webp");
        body.set("display",logoDraft.display,"display.webp");
        body.set("width",String(logoDraft.width));
        body.set("height",String(logoDraft.height));
        res=await fetch(sandboxApiUrl(),{method:"PUT",body});
      } else res=await fetch(sandboxApiUrl(),{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const result=await res.json();
      if (!res.ok) throw new Error(result.error || "บันทึกไม่สำเร็จ");
      setValues(current=>({...current,logo_asset:result.logoAsset??""}));setVersion(result.updatedAt??null);
      setLogoDraft(null); setRemoveLogo(false);
      setStatus("บันทึกข้อมูลทดสอบแล้ว");
    } catch (error) { setStatus(error instanceof Error ? error.message : "บันทึกไม่สำเร็จ กรุณาลองใหม่"); } finally { setSaving(false); }
  }
  const dirtyRef=useRef(false);dirtyRef.current=saving||logoBusy||!!logoDraft||removeLogo||!/^(?:โหลดข้อมูลที่บันทึกแล้ว|ยังไม่มีข้อมูลที่บันทึก|บันทึกข้อมูลทดสอบแล้ว)$/.test(status);
  useEffect(()=>{const guard=(event:Event)=>{if(dirtyRef.current)event.preventDefault();};window.addEventListener("owner-assistant-route-guard",guard);return()=>window.removeEventListener("owner-assistant-route-guard",guard);},[]);
  useEffect(()=>{let active=true;const changed=async()=>{if(dirtyRef.current){setStatus("ผู้ช่วยบันทึกข้อมูลแล้ว กรุณารีเฟรชหลังตรวจข้อมูลที่กรอกค้างไว้");return;}try{const r=await fetch(sandboxApiUrl(),{cache:"no-store"}),body=await r.json();if(!r.ok)throw Error();if(!active)return;if(dirtyRef.current){setStatus("ข้อมูลเปลี่ยนระหว่างกรอก กรุณาตรวจร่างก่อนรีเฟรช");return;}setValues(body.data);setVersion(body.updatedAt??null);setStatus("โหลดข้อมูลที่บันทึกแล้ว");}catch{if(active)setStatus("ยังอ่านกลับข้อมูลใหม่ไม่ได้ กรุณารีเฟรช");}};window.addEventListener("owner-data-changed",changed);return()=>{active=false;window.removeEventListener("owner-data-changed",changed)};},[]);
  const compactStatus=saving?"กำลังบันทึก":/ยังไม่ได้บันทึก|กรุณากดบันทึก|กรุณาตรวจและกดบันทึก/.test(status)?"ยังไม่บันทึก":/บันทึกข้อมูลทดสอบแล้ว|โหลดข้อมูลที่บันทึกแล้ว/.test(status)?"บันทึกแล้ว":/กำลังโหลด/.test(status)?"กำลังโหลด":/ยังไม่มีข้อมูล/.test(status)?"ยังไม่มีข้อมูล":null;
  return <div className="business-page business-sandbox">
    <div className="sandbox-toolbar">
    <nav className="sandbox-section-nav" aria-label="หัวข้อข้อมูลธุรกิจ">
      {sections.map((section, i) => i===2 ? null : <a key={section.title} href={`#section-${i}`} aria-current={selected === i ? "location" : undefined} onClick={event => onSectionLink(event,i)}>{section.title}</a>)}
    </nav>
    <select className="sandbox-mobile-section-select" aria-label="หัวข้อข้อมูลธุรกิจ" value={selected} onChange={e=>selectSection(Number(e.target.value))}>
      {sections.map((section,i)=>i===2?null:<option key={i} value={i}>{section.title}</option>)}
    </select>
    <div className="sandbox-toolbar-actions">
      {compactStatus&&<span className={"sandbox-save-status"+(compactStatus==="ยังไม่บันทึก"?" is-dirty":"")} role="status" title={status} aria-label={status}>{compactStatus}</span>}
      <button type="submit" form="business-sandbox-form" disabled={!ready||saving||logoBusy}>{saving?"กำลังบันทึก…":"บันทึกข้อมูล"}</button>
    </div>
    {!compactStatus&&<p className="sandbox-toolbar-message" role="status">{status}</p>}
    </div>
    <form id="business-sandbox-form" className="profile-sections" onSubmit={save}>
      {sections.map((section, i) => i===2 ? null : <section className="profile-section sandbox-section" id={`section-${i}`} key={section.title} hidden={selected !== i}>
        <div className="profile-section-heading"><div><h2>{section.title}</h2></div></div>
        <div className="profile-fields sandbox-fields">
        {i === 0 && <div className="sandbox-template-label sandbox-field-wide"><span>แม่แบบธุรกิจ</span><strong>รับสั่งทำ</strong><small>ปรับรายละเอียดเฉพาะธุรกิจของคุณได้</small></div>}
        {i===0 && <BusinessLogoField saved={removeLogo?null:parseLogoAsset(values.logo_asset)} draft={logoDraft} disabled={!ready||saving} onBusy={setLogoBusy} onChange={next=>{setLogoDraft(next);setRemoveLogo(false);setStatus("เตรียมโลโก้แล้ว กรุณากดบันทึกข้อมูล");}} onRemove={()=>{setLogoDraft(null);setRemoveLogo(true);setStatus("มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก");}} />}
        {i===1 && <BusinessBrandFields values={values} disabled={!ready||saving} onChange={(key,value)=>{setValues(current=>({...current,[key]:value}));setStatus("มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก");}}/>}
        {i===1 && showLegacyBrand && <p className="sandbox-field-wide brand-legacy-note">ข้อมูลเดิมสำหรับอ้างอิง กรุณาย้ายไปช่องแยกด้านบนหากต้องการ ระบบไม่เปลี่ยนข้อมูลเดิมอัตโนมัติ</p>}
        {section.fields.length ? section.fields.map(([key, label]) => {
          if(key==="ai_preliminary_estimates"){
            return <div key={key} data-owner-field={key} className="profile-field sandbox-field-wide"><span>{shopResponseOptions[key].label}</span><span className="harness-toggle"><input type="checkbox" role="switch" aria-label={shopResponseOptions[key].label} checked={allowsPreliminaryEstimates(values)} disabled={!ready||saving} onChange={e=>{setValues(current=>({...current,[key]:e.target.checked?"on":"off"}));setStatus("มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก");}}/><strong>{allowsPreliminaryEstimates(values)?"เปิด":"ปิด"}</strong></span><small>เมื่อปิด เจ้าของร้านจะเป็นผู้ตรวจและแจ้งราคา ข้อมูลสินค้าและขั้นต่ำยังตอบได้; ใบเสนอราคาจริงต้องให้เจ้าของร้านตรวจเสมอ</small></div>;
          }
          if((shopResponseKeys as readonly string[]).includes(key)) {
            const setting=shopResponseOptions[key as keyof typeof shopResponseOptions];
            const value=validShopResponseSetting(key,values[key])?values[key]:"";
            return <label key={key} data-owner-field={key} className="profile-field sandbox-field-wide"><span>{setting.label}</span><select disabled={!ready||saving} value={value} onChange={e=>{setValues(current=>({...current,[key]:e.target.value}));setStatus("มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก");}}>{Object.entries(setting.options).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><small>มีผลต่อสำนวนคำตอบเท่านั้น ไม่เปลี่ยนราคาและกติกาการส่งต่อ</small></label>;
          }
          const shortField = ["name", "legal_name", "type"].includes(key);
          if (key === "location" && !showLegacyLocation) return null;
          if (i === 1 && !showLegacyBrand) return null;
          const placeholders: Record<string, string> = { name: "ชื่อที่ลูกค้ารู้จัก", legal_name: "เช่น บริษัท ตัวอย่าง จำกัด", type: "เช่น โรงงานรับผลิตเสื้อผ้าตามสั่ง", contact: "เช่น เบอร์โทรศัพท์ อีเมล หรือ LINE", hours: "เช่น กรุณานัดหมายก่อนเข้าพบ หรือเจ้าหน้าที่ติดต่อลูกค้าในวันทำการ", physical_address: "เช่น บ้านเลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์", service_area: "เช่น รับผลิตและจัดส่งทั่วประเทศ หรือระบุจังหวัดที่ให้บริการ", location: "ข้อความเดิมที่เคยบันทึกไว้" };
          const common = { maxLength: 10000, disabled: !ready || saving, value: values[key] ?? "", placeholder: placeholders[key], onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setValues(current => ({ ...current, [key]: event.target.value })); setStatus("มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก"); } };
          const input = <label className={`profile-field${shortField ? "" : " sandbox-field-wide"}`} key={key} data-owner-field={key}><span>{i===1 ? label+" (ข้อมูลเดิม)" : label}</span>{shortField ? <input type="text" {...common} /> : <textarea rows={3} {...common} />}</label>;
          if (key === "location") return <div key={key} className="sandbox-field-wide contact-fields-stack business-legacy-location"><small>เก็บข้อมูลเดิมไว้เพื่ออ้างอิง กรุณาระบุที่อยู่จริงและพื้นที่บริการแยกในช่องใหม่</small>{input}</div>;
          if (key === "hours") return <div key={key} className="sandbox-field-wide contact-fields-stack">
            <BusinessAvailabilityCard disabled={!ready||saving}/>
            <BusinessHoursFields value={values.hours_weekly ?? ""} holidays={values.holiday_calendar ?? ""} disabled={!ready || saving} onHolidaysChange={value => { setValues(current => ({ ...current, holiday_calendar: value })); setStatus("เลือกวันหยุดแล้ว กรุณากดบันทึกข้อมูล"); }} onChange={value => {
              setValues(current => ({ ...current, hours_weekly: value }));
              setStatus("มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก");
            }} />
            <small className="business-hours-guidance">เวลาที่ตั้งไว้ใช้สำหรับหน้าร้านและเจ้าหน้าที่เท่านั้น · AI Admin ตอบ Chat ได้ตลอด 24 ชั่วโมงเมื่อเปิดใช้งานและเครดิตพร้อม หากต้องส่งต่อคน ให้เจ้าหน้าที่ตรวจสอบในเวลาทำการ</small>
            {input}
          </div>;
          if (key !== "contact") return input;
          return <div key={key} className="sandbox-field-wide contact-fields-stack">
            <BusinessContactFields values={values} disabled={!ready || saving} onChange={(field, value) => {
              setValues(current => ({ ...current, [field]: value }));
              setStatus("มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก");
            }} />
            {input}
          </div>;
        }) : <p>จัดการตัวอย่างสินค้า วัตถุดิบ อุปกรณ์ ราคา และเงื่อนไขในเมนูสินค้าและวัตถุดิบ</p>}
        {i === 0 && <div className="business-pin-card sandbox-field-wide">
          <span className="pin-card-icon" aria-hidden="true">⌖</span>
          <div className="business-pin-info">
            <strong>ตำแหน่งบนแผนที่ <span className="pin-optional">ไม่บังคับ</span></strong>
            <p>{pin ? ("placeId" in pin ? "เลือกสถานที่บน Google Maps แล้ว" : `พิกัด ${pin.latitude}, ${pin.longitude}`) : "เพิ่มหมุดสถานที่จริง เพื่อให้ลูกค้าเปิดลิงก์นำทางได้"}</p>
            {pin ? <a href={businessPinHref(pin, values.name)} target="_blank" rel="noopener noreferrer">ตรวจสอบบน Google Maps ↗</a> : <small>หากไม่มีหน้าร้าน สามารถเว้นว่างไว้ได้</small>}
          </div>
          <div className="business-pin-actions">
            <button type="button" className="pin-secondary" disabled={!ready || saving} onClick={() => setPinPickerOpen(true)}>{pin ? "แก้ไขตำแหน่ง" : "ค้นหาหรือปักหมุด"}</button>
            {pin && <button type="button" className="pin-clear" disabled={!ready || saving} onClick={()=>confirm("เอาตำแหน่งบนแผนที่ออกจากข้อมูลธุรกิจหรือไม่?",()=>setPin(null))}>ไม่ระบุตำแหน่ง</button>}
          </div>
        </div>}
        </div>
      </section>)}
    </form>
    {pinPickerOpen && <BusinessPinPicker initialSearch={assistantMapSearch} pin={pin} onConfirm={setPin} onClose={() => {setPinPickerOpen(false);setAssistantMapSearch("");}} />}
  </div>;
}
