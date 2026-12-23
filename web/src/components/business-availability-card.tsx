"use client";
import {useEffect,useState} from "react";
import {activeAvailability,availabilityTime,bangkokInput,validateAvailability,writeAvailability,type AvailabilityOverride,type AvailabilityCommand,type AvailabilityMode} from "@/lib/business-availability";
export default function BusinessAvailabilityCard({disabled}:{disabled:boolean}){
 const [active,setActive]=useState<AvailabilityOverride|null>(null),[until,setUntil]=useState(()=>bangkokInput(new Date(Date.now()+3600000))),[busy,setBusy]=useState(false),[status,setStatus]=useState("กำลังโหลดสถานะ…"),[editing,setEditing]=useState(false),[mode,setMode]=useState<AvailabilityMode>("closed"),[unknown,setUnknown]=useState(false);
 useEffect(()=>{let live=true;const load=()=>fetch("/api/admin/business-availability",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);if(live){setActive(d.availability);setStatus("");}}).catch(()=>{if(live)setStatus("โหลดสถานะไม่สำเร็จ");});
  void load();window.addEventListener("owner-availability-changed",load);window.addEventListener("focus",load);const interval=window.setInterval(()=>setActive(a=>activeAvailability(a)),30000);
  return()=>{live=false;window.removeEventListener("owner-availability-changed",load);window.removeEventListener("focus",load);window.clearInterval(interval);};
 },[]);
 async function change(command:AvailabilityCommand){
  const cmd=validateAvailability(command);
  if(!cmd){setStatus("เลือกเวลาสิ้นสุดในอนาคต ไม่เกิน 24 ชั่วโมง");return;}
  setBusy(true);try{setActive(await writeAvailability(cmd));setEditing(false);setStatus("อัปเดตสถานะแล้ว");}catch(e){setStatus(e instanceof Error?e.message:"บันทึกไม่สำเร็จ");}finally{setBusy(false);}
 }
 const label=active?active.mode==="closed"?"ปิดชั่วคราว":"เปิดนอกเวลาปกติ":"ใช้เวลาทำการตามปกติ";
 const isClosed=active?.mode==="closed"||(editing&&mode==="closed");
 const day=until.slice(0,10),hour=until.slice(11,13),minute=until.slice(14,16);
 const padded=(n:number)=>String(n).padStart(2,"0");
 function edit(next:AvailabilityMode){
  setMode(next);setUnknown(active?.mode===next&&active.until===null);
  if(active?.mode===next&&active.until)setUntil(bangkokInput(new Date(active.until)));
  else setUntil(bangkokInput(new Date(Date.now()+3600000)));
  setEditing(true);setStatus("");
 }
 function toggle(){
  if(active?.mode==="closed"){void change({mode:"clear"});return;}
  if(editing&&mode==="closed"){setEditing(false);return;}
  edit("closed");
 }
 return <div className="business-hours-card sandbox-field-wide availability-card" aria-label="สถานะร้านชั่วคราว">
  <header><strong>สถานะร้านชั่วคราว</strong><p>แยกจากตารางเวลาทำการประจำ ใช้เมื่อออกไปทำธุระหรือไม่สะดวกพบลูกค้า</p></header>
  <div className="availability-control-line">
   <div className="availability-switch-area">
    <span className={!isClosed?"selected":""}>ตามเวลาปกติ</span>
    <button type="button" role="switch" aria-label="ปิดร้านชั่วคราว" aria-checked={isClosed} aria-expanded={editing} className={"availability-toggle"+(isClosed?" is-on":"")} disabled={disabled||busy} onClick={toggle}><span/></button>
    <span className={isClosed?"selected":""}>ปิดชั่วคราว</span>
   </div>
   {editing?<div className="availability-settings">
     <div className="availability-time" role="group" aria-label="เปิดร้านอีกครั้ง (เวลาไทย)"><span>{mode==="closed"?"เปิดร้านอีกครั้ง":"เปิดนอกเวลาปกติถึง"} (เวลาไทย)</span><div className="availability-time-controls"><input type="date" aria-label="วันที่เปิดร้านอีกครั้ง" value={day} onChange={e=>{if(e.target.value)setUntil(e.target.value+"T"+hour+":"+minute);}} disabled={unknown||disabled||busy}/><select aria-label="ชั่วโมงเปิดร้านอีกครั้ง" value={hour} onChange={e=>setUntil(day+"T"+e.target.value+":"+minute)} disabled={unknown||disabled||busy}>{Array.from({length:24},(_,i)=><option key={i}>{padded(i)}</option>)}</select><b aria-hidden="true">:</b><select aria-label="นาทีเปิดร้านอีกครั้ง" value={minute} onChange={e=>setUntil(day+"T"+hour+":"+e.target.value)} disabled={unknown||disabled||busy}>{Array.from({length:60},(_,i)=><option key={i}>{padded(i)}</option>)}</select></div></div>
     {mode==="closed"&&<label className="availability-unknown"><input type="checkbox" checked={unknown} disabled={disabled||busy} onChange={e=>setUnknown(e.target.checked)}/> ยังไม่ทราบเวลา</label>}
     <div className="availability-actions"><button type="button" className="pin-clear" onClick={()=>setEditing(false)}>ยกเลิก</button><button type="button" className="pin-primary" disabled={disabled||busy} onClick={()=>void change(mode==="closed"?{mode,until:unknown?null:until+"+07:00"}:{mode,until:until+"+07:00"})}>ยืนยัน</button></div>
    </div>:active?<div className="availability-status" role="status"><span className={"availability-dot "+(active.mode==="closed"?"is-closed":"is-open")}/><strong>{label}</strong><span>{active.until?"จนถึง "+availabilityTime(active.until):"ยังไม่ทราบเวลากลับ · จนกว่าจะเปิดเอง"}</span><button type="button" className="pin-clear" disabled={disabled||busy} onClick={()=>edit(active.mode)}>แก้ไข</button>{active.mode==="open"&&<button type="button" className="pin-clear" disabled={disabled||busy} onClick={()=>void change({mode:"clear"})}>กลับเวลาปกติ</button>}</div>
    :<div className="availability-status" role="status"><span className="availability-dot"/><strong>{label}</strong><button type="button" className="pin-clear" disabled={disabled||busy} onClick={()=>edit("open")}>เปิดนอกเวลาปกติ</button></div>}
  </div>
  <small>บันทึกแยกทันทีเมื่อยืนยัน · {editing?"ยังไม่เปลี่ยนสถานะจริงจนกดยืนยัน":active?.until===null?"ปิดสวิตช์เมื่อกลับมา":"เมื่อครบเวลาจะกลับไปใช้ตารางเดิม"}{status?" · "+status:""}</small>
 </div>;
}
