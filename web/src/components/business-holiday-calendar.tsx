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
  const referenceCount = months.reduce((sum, _, index) => sum + Array.from({ length: new Date(Date.UTC(year,index+1,0)).getUTCDate() }, (_,i) => referenceHoliday(`${year}-${pad(index+1)}-${pad(i+1)}`)).filter(Boolean).length, 0);
  const quarterCounts = [0, 1, 2, 3].map(quarter => [...selected].filter(date => Math.floor((Number(date.slice(5,7))-1)/3) === quarter).length);
  return <dialog ref={dialog} className="pin-picker holiday-calendar" aria-labelledby="holiday-title" onCancel={onClose}>
    <header className="holiday-hero">
      <div><span className="holiday-hero-kicker">SYNAPSE · BUSINESS PROFILE</span><h2 id="holiday-title">ปฏิทินวันหยุดธุรกิจ</h2><p>วางแผนการให้บริการตลอดปี ให้ลูกค้าทราบกำหนดการที่ถูกต้อง</p></div>
      <div className="holiday-hero-right"><span className="holiday-hero-year">{year+543}</span><span>{archived ? "ประวัติ" : confirmed ? "กำหนดแล้ว" : "ยังไม่ยืนยัน"}</span></div>
      <button type="button" className="holiday-close" aria-label="ปิดปฏิทิน" onClick={onClose}>×</button>
    </header>
    <div className="holiday-overview">
      <label className="holiday-year-control"><span>ปีปฏิทิน (พ.ศ.)</span><select value={year} disabled={dirty} onChange={e => { const next=Number(e.target.value); setYear(next); setSelected(new Set(annual[String(next)]??[])); }}>{years.map(y => <option key={y} value={y}>{y+543}{y<current ? " (ประวัติ)" : ""}</option>)}</select></label>
      <div className="holiday-metric"><i className="holiday-selected-dot" /><div><span>วันหยุดธุรกิจ</span><strong>{selected.size} <small>วัน</small></strong></div></div>
      <div className="holiday-metric"><i className="holiday-reference-dot" /><div><span>วันราชการอ้างอิง</span><strong>{source ? referenceCount : "–"} <small>วัน</small></strong></div></div>
      <div className="holiday-legend"><span><i className="holiday-reference-dot" /> อ้างอิงเท่านั้น</span><span><i className="holiday-selected-dot" /> ร้านเลือกหยุด</span></div>
    </div>
    {!confirmed && !archived && <p className="holiday-warning" role="status">ยังไม่ได้กำหนดวันหยุดประจำปี {year+543} · หากไม่มีวันหยุดเพิ่มเติม กดยืนยันได้เลย</p>}
    {dirty && <p className="holiday-warning">กรุณายืนยันหรือยกเลิกการเลือกก่อนเปลี่ยนปี</p>}
    {archived && <p className="holiday-source">ปีที่ผ่านมาเก็บไว้เพื่ออ้างอิงเท่านั้น</p>}
    <p className="holiday-source">{source ? <a href={source.url} target="_blank" rel="noopener noreferrer">{source.text} ↗</a> : "ยังไม่มีชุดอ้างอิงวันหยุดราชการปีนี้ เลือกวันหยุดธุรกิจเองได้ตามปกติ"}</p>
    <div className="holiday-quarters">
      {[0,1,2,3].map(quarter => <section className="holiday-quarter" aria-label={`ไตรมาส ${quarter+1}`} key={quarter}>
        <header className="holiday-quarter-heading"><div><span>Q{quarter+1}</span><h3>{months[quarter*3]} – {months[quarter*3+2]}</h3></div><span className="holiday-quarter-count">เลือก {quarterCounts[quarter]} วัน</span></header>
        <div className="holiday-months">
      {months.slice(quarter*3,quarter*3+3).map((month, offset) => {
        const index = quarter*3+offset;
        const first = (new Date(Date.UTC(year,index,1)).getUTCDay()+6)%7;
        const count = new Date(Date.UTC(year,index+1,0)).getUTCDate();
        const notes: { day:number; label:string }[] = [];
        const buttons = Array.from({length:count},(_,i) => {
          const day=i+1, date=`${year}-${pad(index+1)}-${pad(day)}`;
          const reference=referenceHoliday(date), checked=selected.has(date);
          if(reference) notes.push({day,label:reference});
          return <button key={date} type="button" aria-pressed={checked} aria-label={`${day} ${month} ${year+543}${reference ? " – "+reference : ""}`} title={reference ?? `${day} ${month}`} className={`holiday-date${reference ? " is-reference" : ""}${checked ? " is-selected" : ""}`} disabled={archived} onClick={() => setSelected(current => { const next=new Set(current); if(next.has(date)) next.delete(date); else next.add(date); return next; })}>{day}{reference && <i aria-hidden="true" />}</button>;
        });
        const monthSelected = [...selected].filter(date => date.startsWith(`${year}-${pad(index+1)}-`)).length;
        return <section key={month} className="holiday-month"><header className="holiday-month-heading"><span>{pad(index+1)}</span><h4>{month}</h4>{monthSelected > 0 && <small>{monthSelected} วัน</small>}</header><div className="holiday-grid">{["จ","อ","พ","พฤ","ศ","ส","อา"].map((d,i)=><span key={i} className="holiday-weekday">{d}</span>)}{Array.from({length:first},(_,i) => <span key={"empty"+i} />)}{buttons}</div>{notes.length>0 && <ul className="holiday-notes">{notes.map(note => <li key={note.day}>{note.day} {note.label}</li>)}</ul>}</section>;
      })}
        </div>
      </section>)}
    </div>
    <footer className="pin-picker-footer holiday-footer"><span>ปี {year+543} · เลือก {selected.size} วัน</span><button type="button" className="pin-secondary" onClick={onClose}>{archived ? "ปิด" : "ยกเลิก"}</button>{!archived && <button type="button" className="pin-primary" onClick={() => onConfirm({...annual,[String(year)]:[...selected].sort()})}>ยืนยันวันหยุดปีนี้</button>}</footer>
  </dialog>;
}
