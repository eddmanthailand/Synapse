"use client";
import {useEffect,useState} from "react";
import {activeAvailability,availabilityTime,bangkokInput,validateAvailability,writeAvailability,type AvailabilityOverride,type AvailabilityCommand} from "@/lib/business-availability";
export default function BusinessAvailabilityCard({disabled}:{disabled:boolean}){
 const [active,setActive]=useState<AvailabilityOverride|null>(null),[until,setUntil]=useState(()=>bangkokInput(new Date(Date.now()+3600000))),[busy,setBusy]=useState(false),[status,setStatus]=useState("กำลังโหลดสถานะ…");
 useEffect(()=>{let live=true;const load=()=>fetch("/api/admin/business-availability",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);if(live){setActive(d.availability);setStatus("");}}).catch(()=>{if(live)setStatus("โหลดสถานะไม่สำเร็จ");});
  void load();window.addEventListener("owner-availability-changed",load);const interval=window.setInterval(()=>setActive(a=>activeAvailability(a)),30000);
  return()=>{live=false;window.removeEventListener("owner-availability-changed",load);window.clearInterval(interval);};
 },[]);
 async function change(mode:AvailabilityCommand["mode"]){
  const cmd=validateAvailability(mode==="clear"?{mode}:{mode,until:until+"+07:00"});
  if(!cmd){setStatus("เลือกเวลาสิ้นสุดในอนาคต ไม่เกิน 24 ชั่วโมง");return;}
  setBusy(true);try{setActive(await writeAvailability(cmd));setStatus("อัปเดตสถานะแล้ว");}catch(e){setStatus(e instanceof Error?e.message:"บันทึกไม่สำเร็จ");}finally{setBusy(false);}
 }
 return <div className="business-hours-card sandbox-field-wide" aria-label="สถานะร้านชั่วคราว">
  <header><strong>สถานะร้านชั่วคราว</strong><p>ใช้สำหรับช่วงที่ไม่สะดวกพบลูกค้า โดยไม่เปลี่ยนตารางประจำสัปดาห์</p></header>
  <p role="status"><strong>{active?active.mode==="closed"?"ไม่สะดวกชั่วคราว":"เปิดชั่วคราว":"ใช้เวลาทำการตามปกติ"}</strong>{active?" ถึง "+availabilityTime(active.until):""}</p>
  <label className="profile-field"><span>จนถึง (เวลาไทย)</span><input type="datetime-local" value={until} onChange={e=>setUntil(e.target.value)} disabled={disabled||busy}/></label>
  <div className="hours-copy-row"><button type="button" className="pin-secondary" disabled={disabled||busy} onClick={()=>change("closed")}>ปิดชั่วคราว</button><button type="button" className="pin-secondary" disabled={disabled||busy} onClick={()=>change("open")}>เปิดชั่วคราว</button><button type="button" className="pin-secondary" disabled={disabled||busy||!active} onClick={()=>change("clear")}>กลับเวลาปกติ</button></div>
  <small>สถานะนี้บันทึกแยกทันที เมื่อครบเวลาจะกลับไปใช้ตารางเดิมอัตโนมัติ{status?" · "+status:""}</small>
 </div>;
}
