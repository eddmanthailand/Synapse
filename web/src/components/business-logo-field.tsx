import {useConfirmAction} from "@/components/confirm-action";
import { useEffect, useRef, useState } from "react";
import { prepareBusinessLogo } from "@/lib/business-logo-client";
import { logoMimeTypes, logoSizeFor, logoVariantUrl, type LogoAsset, type PreparedLogo } from "@/lib/business-logo";

export default function BusinessLogoField({ saved, draft, disabled, onChange, onRemove, onBusy }: { saved: LogoAsset | null; draft: PreparedLogo | null; disabled: boolean; onChange:(draft:PreparedLogo)=>void; onRemove:()=>void; onBusy:(busy:boolean)=>void }) {
  const confirm=useConfirmAction();
  const [error,setError]=useState("");
  const [preview,setPreview]=useState("");
  const [preparing,setPreparing]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  useEffect(()=>()=>{ if(preview) URL.revokeObjectURL(preview); },[preview,draft]);
  const src=draft ? preview : saved ? logoVariantUrl(saved,"display") : "";
  const variantWidths=saved ? { small:logoSizeFor(saved.width,saved.height,160).width,display:logoSizeFor(saved.width,saved.height,960).width } : null;
  const sources=!draft && saved && variantWidths ? (variantWidths.small===variantWidths.display ? undefined : `${logoVariantUrl(saved,"small")} ${variantWidths.small}w, ${logoVariantUrl(saved,"display")} ${variantWidths.display}w`) : undefined;
  async function choose(file:File) {
    setPreparing(true); onBusy(true); setError("");
    try { const next=await prepareBusinessLogo(file); setPreview(URL.createObjectURL(next.display)); onChange(next); } catch(e) { setError(e instanceof Error ? e.message : "ไม่สามารถอ่านโลโก้ได้"); }
    finally { setPreparing(false); onBusy(false); if(input.current) input.current.value=""; }
  }
  return <div className="business-logo-card sandbox-field-wide">
    <div className="business-logo-preview">
      {/* eslint-disable-next-line @next/next/no-img-element -- local previews and authenticated private assets, never Next Image optimization */}
      {src ? <img src={src} srcSet={sources} sizes="(max-width: 650px) 112px, 160px" alt="โลโก้ธุรกิจ" /> : <span aria-hidden="true">LOGO</span>}
    </div>
    <div className="business-logo-info"><strong>โลโก้ธุรกิจ <span className="pin-optional">ไม่บังคับ</span></strong>
      <p>อัปโหลดครั้งเดียว ระบบเตรียม WebP สำหรับส่วนแสดงผลและเก็บต้นฉบับไว้</p><small>PNG · JPG · WebP · SVG | ไม่เกิน 5 MB · รองรับพื้นโปร่งใส</small>
      {draft ? <p role="status">เตรียมไฟล์แล้ว · กรุณากดบันทึกข้อมูล</p> : saved && <p>ขนาดต้นฉบับ {saved.width} × {saved.height} px</p>}
      {error && <p className="pin-error" role="status">{error}</p>}
    </div>
    <div className="business-pin-actions">
      <input ref={input} type="file" accept={logoMimeTypes.join(",")} hidden onChange={e=>{const file=e.target.files?.[0]; if(file) void choose(file);}} />
      <button type="button" className="pin-secondary" disabled={disabled || preparing} onClick={()=>input.current?.click()}>{preparing ? "กำลังเตรียมรูป…" : src ? "เปลี่ยนโลโก้" : "อัปโหลดโลโก้"}</button>
      {(draft || saved) && <button type="button" className="pin-clear" disabled={disabled || preparing} onClick={()=>confirm("เอาโลโก้ออกจากข้อมูลธุรกิจหรือไม่?",()=>{setError("");setPreview("");onRemove();})}>ไม่ใช้โลโก้</button>}
    </div>
  </div>;
}
