import {useConfirmAction} from "@/components/confirm-action";
import {useEffect, useState } from "react";
import BusinessHolidayCalendar from "@/components/business-holiday-calendar";
import { annualHolidayStatus, parseAnnualHolidays } from "@/lib/business-holidays";
import { dayForMode, emptyBusinessHours, hourModes, parseBusinessHours, weekdays, type BusinessHours, type DayHours, type HourMode } from "@/lib/business-hours";

const modeLabels: Record<HourMode, string> = { unset: "ยังไม่ระบุ", open: "เปิดตามเวลา", closed: "ปิด", appointment: "ตามนัด", all_day: "เปิด 24 ชม." };
const two = (n: number) => String(n).padStart(2, "0");
const hours = Array.from({ length: 24 }, (_, i) => two(i));
const mins = Array.from({ length: 12 }, (_, i) => two(i * 5));

function TimeSelect({ value, label, caption, disabled, onChange }: { value: string; label: string; caption: string; disabled: boolean; onChange: (value: string) => void }) {
  const [hour, minute] = value.split(":");
  const minuteOptions = Array.from(new Set([...mins, minute])).sort();
  return <div className="hours-time-select"><span className="hours-time-caption" aria-hidden="true">{caption}</span><div>
    <select aria-label={label + " ชั่วโมง"} disabled={disabled} value={hour} onChange={e => onChange(e.target.value + ":" + minute)}>{hours.map(h => <option key={h}>{h}</option>)}</select>
    <span aria-hidden="true">:</span>
    <select aria-label={label + " นาที"} disabled={disabled} value={minute} onChange={e => onChange(hour + ":" + e.target.value)}>{minuteOptions.map(m => <option key={m}>{m}</option>)}</select>
  </div></div>;
}

function DayRow({ label, day, disabled, onChange, allowUnset = true,fieldKey }: { label: string; day: DayHours; disabled: boolean; onChange: (value: DayHours) => void; allowUnset?: boolean;fieldKey?:string }) {
  const confirm=useConfirmAction();
  return <div className="hours-day-row" data-owner-field={fieldKey}><strong>{label}</strong>
    <select aria-label={`สถานะ ${label}`} disabled={disabled} value={day.mode} onChange={e => onChange(dayForMode(e.target.value as HourMode))}>
      {hourModes.filter(mode => allowUnset || mode !== "unset").map(mode => <option value={mode} key={mode}>{modeLabels[mode]}</option>)}
    </select>
    <div className="hours-ranges">
      {day.mode === "open" && day.ranges.map((range, index) => <div className="hours-range" key={index}>
        <TimeSelect value={range.start} label={`${label} เปิด ช่วง ${index + 1}`} caption={index===0?"เปิด":"เปิด ช่วง 2"} disabled={disabled} onChange={start => onChange({ ...day, ranges: day.ranges.map((r, i) => i === index ? { ...r, start } : r) })} />
        <TimeSelect value={range.end} label={`${label} ปิด ช่วง ${index + 1}`} caption={index===0?"ปิด":"ปิด ช่วง 2"} disabled={disabled} onChange={end => onChange({ ...day, ranges: day.ranges.map((r, i) => i === index ? { ...r, end } : r) })} />
        <div className="hours-range-actions">
          {index===0&&day.ranges.length<2&&<button type="button" className="pin-secondary" aria-label="+ เพิ่มช่วงเวลา (พักระหว่างช่วง)" title="เพิ่มช่วงเวลา (พักระหว่างช่วง)" disabled={disabled} onClick={() => onChange({ ...day, ranges: [...day.ranges, { start: "13:00", end: "18:00" }] })}>+ เพิ่มช่วงเวลา</button>}
          {index > 0 && <button type="button" className="pin-clear" aria-label={`ลบช่วง ${index + 1} ${label}`} disabled={disabled} onClick={() => confirm("ลบช่วงเวลาที่ "+(index+1)+" ของ "+label+" หรือไม่?",()=>onChange({ ...day, ranges: day.ranges.filter((_, i) => i !== index) }))}>ลบช่วง</button>}
          {range.end < range.start && <small>ปิดวันถัดไป</small>}
        </div>
      </div>)}
      {day.mode!=="open"&&<div className="hours-range hours-empty-range" aria-hidden="true"><span>—</span><span>—</span></div>}
    </div>
  </div>;
}

export default function BusinessHoursFields({ value, holidays, disabled, onChange, onHolidaysChange }: { value: string; holidays: string; disabled: boolean; onChange: (value: string) => void; onHolidaysChange: (value: string) => void }) {
  const confirm=useConfirmAction();
  const parsed = parseBusinessHours(value);
  // Editing may create a transient invalid range. Keep typed JSON so the owner can correct it before saving.
  const readDraft = () => { try { return value ? JSON.parse(value) as BusinessHours : emptyBusinessHours(); } catch { return emptyBusinessHours(); } };
  const candidate = readDraft();
  const config = candidate?.timezone === "Asia/Bangkok" && Array.isArray(candidate.days) && candidate.days.length === 7 && Array.isArray(candidate.exceptions) ? candidate : emptyBusinessHours();
  const [date, setDate] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  useEffect(()=>{if(new URLSearchParams(location.search).get("calendar")==="1")setCalendarOpen(true)},[]);
  const annual = parseAnnualHolidays(holidays) ?? {};
  const { year: currentYear, configured: holidaysConfigured, dates: selectedHolidays } = annualHolidayStatus(annual);
  const [copyDay, setCopyDay] = useState(0);
  const update = (next: BusinessHours) => onChange(JSON.stringify(next));
  return <div className="business-hours-card sandbox-field-wide">
    <header><strong>ตารางเวลาให้บริการ</strong><p>เวลาไทย (Asia/Bangkok) · เวลา 24 ชั่วโมง · ระบุเฉพาะวันที่ทราบ</p></header>
    <div className="hours-copy-row"><label><span>ใช้เวลาจากวัน</span><select disabled={disabled} value={copyDay} onChange={e => setCopyDay(Number(e.target.value))}>{weekdays.map((day, i) => <option key={day} value={i}>{day}</option>)}</select></label>
      <button type="button" className="pin-secondary" disabled={disabled || config.days[copyDay].mode === "unset"} onClick={() => update({ ...config, days: weekdays.map(() => config.days[copyDay]) })}>ใช้กับทุกวัน</button></div>
    <div className="hours-table-heading" aria-hidden="true"><span>วัน</span><span>สถานะ</span><div className="hours-range"><span>เวลาเปิด</span><span>เวลาปิด</span><span>ช่วงเวลาเพิ่มเติม</span></div></div>
    {config.days.map((day, i) => <DayRow key={weekdays[i]} label={weekdays[i]} fieldKey={"hours:"+i} day={day} disabled={disabled} onChange={next => update({ ...config, days: config.days.map((current, index) => index === i ? next : current) })} />)}
    <div className="hours-exceptions" data-owner-field="hours:exceptions"><strong>วันหยุดและการปรับเวลาทำการ</strong>
      <div className="business-pin-card" data-owner-field="hours:holidays">
        <div className="business-pin-info"><strong>วันหยุดประจำปี {currentYear+543}</strong>
          {holidaysConfigured ? <p>กำหนดแล้ว {selectedHolidays.length} วัน</p> : <p className="holiday-warning" role="status">ยังไม่ได้กำหนดวันหยุดประจำปี {currentYear+543}</p>}
          <small>วันราชการอ้างอิงเท่านั้น · วันหยุดที่เลือกมีผลเหนือเวลาเปิด-ปิดอื่น</small></div>
        <button type="button" className="pin-secondary" disabled={disabled} onClick={() => setCalendarOpen(true)}>เปิดปฏิทินรายปี</button>
      </div>
      {calendarOpen && <BusinessHolidayCalendar annual={annual} onClose={() => setCalendarOpen(false)} onConfirm={next => { onHolidaysChange(JSON.stringify(next)); setCalendarOpen(false); }} />}
      <strong>ปรับเวลาทำการเฉพาะวัน</strong><p>เช่น เปิดในวันหยุดประจำสัปดาห์ ปิดเร็ว หรือหยุดเฉพาะวันที่กำหนด</p>
      {config.exceptions.map((exception, i) => <div key={exception.date} className="hours-exception-row">
        <DayRow label={exception.date} day={exception.hours} allowUnset={false} disabled={disabled} onChange={next => update({ ...config, exceptions: config.exceptions.map((current, index) => index === i ? { ...current, hours: next } : current) })} />
        <button type="button" className="pin-clear" disabled={disabled} onClick={() => confirm("เอาการปรับเวลาทำการของวันที่ "+exception.date+" ออกหรือไม่? จะกลับไปใช้เวลาเปิด-ปิดตามปกติ",()=>update({ ...config, exceptions: config.exceptions.filter((_, index) => index !== i) }))}>ยกเลิกการปรับเวลา</button>
      </div>)}
      <div className="hours-copy-row"><label><span>เลือกวันที่ต้องการปรับ</span><input type="date" disabled={disabled} value={date} onChange={e => setDate(e.target.value)} /></label><button type="button" className="pin-secondary" disabled={disabled || !date || config.exceptions.length >= 30 || config.exceptions.some(item => item.date === date)} onClick={() => { update({ ...config, exceptions: [...config.exceptions, { date, hours: dayForMode("closed") }].sort((a, b) => a.date.localeCompare(b.date)) }); setDate(""); }}>+ เพิ่มวันที่ต้องการปรับ</button></div>
    </div>
    {value && !parsed && <p className="pin-error" role="status">กรุณาตรวจสอบเวลาเปิด-ปิดและช่วงเวลาที่ซ้อนกันก่อนบันทึก</p>}
  </div>;
}
