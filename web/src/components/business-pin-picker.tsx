import { useCallback, useEffect, useRef, useState } from "react";
import { businessPinError, businessPinHref, parseBusinessPin, type BusinessPin } from "@/lib/business-pin";

import BusinessLiveMap from "@/components/business-live-map";

type Props = { pin: BusinessPin | null; onConfirm: (pin: BusinessPin | null) => void; onClose: () => void };

export default function BusinessPinPicker({ pin, onConfirm, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [latitude, setLatitude] = useState(pin?.latitude ?? "");
  const [longitude, setLongitude] = useState(pin?.longitude ?? "");
  const next = parseBusinessPin(latitude, longitude);
  const hasInput = !!(latitude.trim() || longitude.trim());

  useEffect(() => { dialog.current?.showModal(); }, []);
  const selectPin = useCallback((selected: BusinessPin) => {
    setLatitude(selected.latitude); setLongitude(selected.longitude);
  }, []);

  return <dialog ref={dialog} className="pin-picker" aria-labelledby="pin-picker-title" onCancel={onClose}>
    <header className="pin-picker-header">
      <div><span className="pin-eyebrow">ตำแหน่งธุรกิจ</span><h2 id="pin-picker-title">ค้นหาหรือปักหมุด</h2><p>ระบุตำแหน่งที่ลูกค้าสามารถเดินทางไปถึงได้จริง</p></div>
      <button type="button" className="pin-icon-button" aria-label="ปิดหน้าต่าง" onClick={onClose}>×</button>
    </header>
    <BusinessLiveMap pin={next} onSelect={selectPin} />
    <div className="pin-coordinates">
      <label className="profile-field"><span>ละติจูด (Latitude)</span><input inputMode="decimal" value={latitude} onChange={e => setLatitude(e.target.value)} placeholder="13.7563" aria-invalid={hasInput && !next} /></label>
      <label className="profile-field"><span>ลองจิจูด (Longitude)</span><input inputMode="decimal" value={longitude} onChange={e => setLongitude(e.target.value)} placeholder="100.5018" aria-invalid={hasInput && !next} /></label>
    </div>
    {hasInput && !next && <p className="pin-error" role="status">{businessPinError}</p>}
    {next && <p className="pin-valid" role="status"><a href={businessPinHref(next)} target="_blank" rel="noopener noreferrer">ตรวจสอบพิกัดบน Google Maps ↗</a></p>}
    <footer className="pin-picker-footer"><button className="pin-secondary" type="button" onClick={onClose}>ยกเลิก</button><button className="pin-primary" type="button" disabled={!next} onClick={() => { if (next) onConfirm(next); }}>ยืนยันตำแหน่ง</button></footer>
  </dialog>;
}
