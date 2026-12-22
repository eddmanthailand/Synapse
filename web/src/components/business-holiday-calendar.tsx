import { useEffect, useRef, useState } from "react";
import { currentBusinessYear, holidaySources, referenceHoliday, type AnnualHolidays } from "@/lib/business-holidays";
const months = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
const pad = (n: number) => String(n).padStart(2, "0");

export default function BusinessHolidayCalendar({ annual, onConfirm, onClose }: { annual: AnnualHolidays; onConfirm: (annual: AnnualHolidays) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const current = currentBusinessYear();
  const [year, setYear] = useState(current);
  const [selected, setSelected] = useState(() => new Set(annual[String(current)] ?? []));
  useEffect(() => { dialog.current?.showModal(); }, []);
  const years = Array.from(new Set([current, current + 1, ...Object.keys(annual).map(Number)])).sort((a,b) => a-b);
  const source = holidaySources[year];
  const saved = annual[String(year)];
  const dirty = selected.size !== (saved?.length ?? 0) || [...selected].some(date => !saved?.includes(date));
  const confirmed = !!saved;
  const archived = year < current;
  return <dialog ref={dialog} className="pin-picker holiday-calendar" aria-labelledby="holiday-title" onCancel={onClose}>
    <header className="pin-picker-header"><div><span className="pin-eyebrow">เวลาให้บริการ</span><h2 id="holiday-title">ปฏิทินวันหยุดธุรกิจ</h2><p>กดเลือกวันที่ร้านหยุดจริง วันหยุดราชการแสดงไว้เพื่ออ้างอิงเท่านั้น</p></div><button type="button" className="pin-icon-button" aria-label="ปิดปฏิทิน" onClick={onClose}>×</button></header>
    <div className="holiday-toolbar">
      <label><span>ปีปฏิทิน (พ.ศ.)</span><select value={year} disabled={dirty} onChange={e => { const next=Number(e.target.value); setYear(next); setSelected(new Set(annual[String(next)]??[])); }}>{years.map(y => <option key={y} value={y}>{y+543}{y<current ? " (ประวัติ)" : ""}</option>)}</select></label>
      <div className="holiday-legend"><span><i className="holiday-reference-dot" /> วันหยุดราชการอ้างอิง</span><span><i className="holiday-selected-dot" /> ร้านเลือกหยุด</span></div>
      <strong>{selected.size} วันในปี {year+543}</strong>
    </div>
    {!confirmed && !archived && <p className="holiday-warning" role="status">ยังไม่ได้กำหนดวันหยุดประจำปี {year+543} · หากไม่มีวันหยุดเพิ่มเติม กดยืนยันได้เลย</p>}
    {dirty && <p className="holiday-warning">กรุณายืนยันหรือยกเลิกการเลือกก่อนเปลี่ยนปี</p>}
    {archived && <p className="holiday-source">ปีที่ผ่านมาเก็บไว้เพื่ออ้างอิงเท่านั้น</p>}
    <p className="holiday-source">{source ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.text} ↗</a> : "ยังไม่มีชุดอ้างอิงวันหยุดราชการปีนี้ เลือกวันหยุดธุรกิจเองได้ตามปกติ"}</p>
    <div className="holiday-months">
      {months.map((month, index) => {
        const first = (new Date(Date.UTC(year,index,1)).getUTCDay()+6)%7;
        const count = new Date(Date.UTC(year,index+1,0)).getUTCDate();
        const notes: { day:number; label:string }[] = [];
        const buttons = Array.from({length:count},(_,i) => {
          const day=i+1, date=`${year}-${pad(index+1)}-${pad(day)}`;
          const reference=referenceHoliday(date), checked=selected.has(date);
          if(reference) notes.push({day,label:reference});
          return <button key={date} type="button" aria-pressed={checked} aria-label={`${day} ${month} ${year+543}${reference ? " – "+reference : ""}`} title={reference ?? `${day} ${month}`} className={`holiday-date${reference ? " is-reference" : ""}${checked ? " is-selected" : ""}`} disabled={archived} onClick={() => setSelected(current => { const next=new Set(current); if(next.has(date)) next.delete(date); else next.add(date); return next; })}>{day}{reference && <i aria-hidden="true" />}</button>;
        });
        return <section key={month} className="holiday-month"><h3>{month}</h3><div className="holiday-grid">{["จ","อ","พ","พฤ","ศ","ส","อา"].map((d,i)=><span key={i} className="holiday-weekday">{d}</span>)}{Array.from({length:first},(_,i) => <span key={"empty"+i} />)}{buttons}</div>{notes.length>0 && <ul className="holiday-notes">{notes.map(note => <li key={note.day}>{note.day} {note.label}</li>)}</ul>}</section>;
      })}
    </div>
    <footer className="pin-picker-footer holiday-footer"><span>ปี {year+543} · เลือก {selected.size} วัน</span><button type="button" className="pin-secondary" onClick={onClose}>{archived ? "ปิด" : "ยกเลิก"}</button>{!archived && <button type="button" className="pin-primary" onClick={() => onConfirm({...annual,[String(year)]:[...selected].sort()})}>ยืนยันวันหยุดปีนี้</button>}</footer>
  </dialog>;
}
