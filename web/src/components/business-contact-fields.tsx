import {useConfirmAction} from "@/components/confirm-action";
import { useState } from "react";
import { contactFields, contactLink, type ContactKey } from "@/lib/business-contact";

type Props = { values: Record<string, string>; disabled: boolean; onChange: (key: ContactKey, value: string) => void };

export default function BusinessContactFields({ values, disabled, onChange }: Props) {
  const confirm=useConfirmAction();
  const [added, setAdded] = useState<ContactKey[]>([]);
  const [selection, setSelection] = useState<ContactKey | "">("");
  const shown = contactFields.filter(({ key }) => added.includes(key) || !!values[key]?.trim());
  const available = contactFields.filter(field => !shown.includes(field));

  return <div className="business-contact-card sandbox-field-wide">
    <div className="contact-card-header"><div><strong>ช่องทางติดต่อหลัก</strong><p>เพิ่มเฉพาะช่องทางที่ธุรกิจใช้จริง ระบบจะเตรียมลิงก์สำหรับติดต่อให้</p></div></div>
    {shown.map(field => {
      const value = values[field.key] ?? "";
      const href = contactLink(field.key, value);
      return <div key={field.key} className="contact-channel-row">
        <label className="profile-field"><span>{field.label}</span><input type={field.type === "email" ? "text" : field.type} inputMode={field.type === "email" ? "email" : field.type === "tel" ? "tel" : "url"} value={value} placeholder={field.placeholder} disabled={disabled} maxLength={2048} aria-invalid={!!value.trim() && !href} onChange={event => onChange(field.key, event.target.value)} /></label>
        <div className="contact-channel-actions">
          {href && <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">ตรวจสอบ ↗</a>}
          <button type="button" className="pin-clear" disabled={disabled} aria-label={`เอา ${field.label} ออก`} onClick={() => confirm("เอาช่องทาง "+field.label+" ออกจากข้อมูลธุรกิจหรือไม่?",()=>{onChange(field.key, "");setAdded(current=>current.filter(key=>key!==field.key));})}>เอาออก</button>
        </div>
        {!!value.trim() && !href && <small className="pin-error">กรุณาระบุ {field.label} ในรูปแบบที่ถูกต้อง</small>}
      </div>;
    })}
    {available.length > 0 && <div className="contact-add-row">
      <label><span className="contact-select-label">เพิ่มช่องทาง</span><select disabled={disabled} value={selection} onChange={event => setSelection(event.target.value as ContactKey | "")}>
        <option value="">เลือกช่องทางติดต่อ</option>
        {available.map(field => <option key={field.key} value={field.key}>{field.label}</option>)}
      </select></label>
      <button type="button" className="pin-secondary" disabled={disabled || !selection} onClick={() => { if (selection && available.some(field => field.key === selection)) setAdded(current => [...current, selection]); setSelection(""); }}>+ เพิ่ม</button>
    </div>}
  </div>;
}
