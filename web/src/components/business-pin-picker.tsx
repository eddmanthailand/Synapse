import { useCallback, useEffect, useRef, useState } from "react";
import { businessPinError, businessPinHref, parseBusinessPin, type BusinessPin, type BusinessLocation, type BusinessPlace } from "@/lib/business-pin";
import BusinessLiveMap from "@/components/business-live-map";

type Props = { pin: BusinessLocation | null; initialSearch?:string; onConfirm: (pin: BusinessLocation | null) => void; onClose: () => void };

export default function BusinessPinPicker({ pin, initialSearch,onConfirm, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const manual = pin && !("placeId" in pin) ? pin : null;
  const [latitude, setLatitude] = useState(manual?.latitude ?? "");
  const [longitude, setLongitude] = useState(manual?.longitude ?? "");
  const [place, setPlace] = useState<BusinessPlace | null>(pin && "placeId" in pin ? pin : null);
  const [preview, setPreview] = useState<BusinessPin | null>(null);
  const currentPlace = useRef(place);
  const next = parseBusinessPin(latitude, longitude);
  const selection = place ?? next;
  const hasInput = !!(latitude.trim() || longitude.trim());

  useEffect(() => { dialog.current?.showModal(); }, []);
  const selectPin = useCallback((selected: BusinessPin, selectedPlace?: BusinessPlace) => {
    currentPlace.current = selectedPlace ?? null;
    setPlace(selectedPlace ?? null);
    setPreview(selectedPlace ? selected : null);
    setLatitude(selectedPlace ? "" : selected.latitude);
    setLongitude(selectedPlace ? "" : selected.longitude);
  }, []);
  const restorePreview = useCallback((selected: BusinessPin, selectedPlace: BusinessPlace) => {
    if (currentPlace.current?.placeId === selectedPlace.placeId) setPreview(selected);
  }, []);

  return <dialog ref={dialog} className="pin-picker" aria-labelledby="pin-picker-title" onCancel={onClose}>
    <header className="pin-picker-header">
      <div><span className="pin-eyebrow">ตำแหน่งธุรกิจ</span><h2 id="pin-picker-title">ค้นหาหรือปักหมุด</h2><p>ระบุตำแหน่งที่ลูกค้าสามารถเดินทางไปถึงได้จริง</p></div>
      <button type="button" className="pin-icon-button" aria-label="ปิดหน้าต่าง" onClick={onClose}>×</button>
    </header>
    <BusinessLiveMap initialSearch={initialSearch} pin={place ? preview : next} savedPlaceId={pin && "placeId" in pin ? pin.placeId : undefined} onSelect={selectPin} onRestorePreview={restorePreview} />
    {place && <p className="pin-valid" role="status">เลือกสถานที่จาก Google Maps แล้ว ระบบบันทึกเฉพาะรหัสสถานที่{preview ? ` (พิกัดตัวอย่าง ${preview.latitude}, ${preview.longitude})` : ""}</p>}
    <div className="pin-coordinates">
      <label className="profile-field"><span>ละติจูด (Latitude)</span><input inputMode="decimal" value={latitude} onChange={e => { currentPlace.current = null; setPlace(null); setPreview(null); setLatitude(e.target.value); }} placeholder="13.7563" aria-invalid={hasInput && !next} /></label>
      <label className="profile-field"><span>ลองจิจูด (Longitude)</span><input inputMode="decimal" value={longitude} onChange={e => { currentPlace.current = null; setPlace(null); setPreview(null); setLongitude(e.target.value); }} placeholder="100.5018" aria-invalid={hasInput && !next} /></label>
    </div>
    {hasInput && !next && <p className="pin-error" role="status">{businessPinError}</p>}
    {selection && <p className="pin-valid" role="status"><a href={businessPinHref(selection)} target="_blank" rel="noopener noreferrer">ตรวจสอบตำแหน่งบน Google Maps ↗</a></p>}
    <footer className="pin-picker-footer"><button className="pin-secondary" type="button" onClick={onClose}>ยกเลิก</button><button className="pin-primary" type="button" disabled={!selection} onClick={() => { if (selection) onConfirm(selection); }}>ยืนยันตำแหน่ง</button></footer>
  </dialog>;
}
