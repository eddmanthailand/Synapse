"use client";
import "./owner-staff-workspace.css";
import OwnerStaffAccessPreview from "./owner-staff-access-preview";
import {useEffect,useState,useRef} from "react";
import {useConfirmAction} from "@/components/confirm-action";
import {staffKinds,staffKindLabels,type OwnerStaff,type StaffFields,type StaffAction,type StaffWorkType} from "@/lib/owner-staff";
const api="/api/admin/owner-staff";
const blank:StaffFields={team_name:"",person_name:"",work_type:"cutting",enabled:true};
export default function OwnerStaffWorkspace(){
 const [tab,setTab]=useState<"jobs"|"access">("jobs");
 const [staff,setStaff]=useState<OwnerStaff[]>([]),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[status,setStatus]=useState(""),[kind,setKind]=useState<StaffWorkType|"all">("all"),[filter,setFilter]=useState<"all"|"active"|"disabled">("all"),[q,setQ]=useState(""),[form,setForm]=useState<{id:string;original?:OwnerStaff;fields:StaffFields}|null>(null);
 const editor=useRef<HTMLFormElement>(null),inFlight=useRef(false),confirm=useConfirmAction();
 async function load(){setLoading(true);setError("");try{const res=await fetch(api,{cache:"no-store"});const data=await res.json();if(!res.ok)throw Error(data.error);setStaff(data.staff??[]);}catch(e){setError(e instanceof Error?e.message:"โหลดรายชื่อไม่ได้");}finally{setLoading(false);}}
 useEffect(()=>{void load();const changed=()=>{void load()};window.addEventListener("owner-data-changed",changed);return()=>window.removeEventListener("owner-data-changed",changed)},[]);
 useEffect(()=>{if(form)editor.current?.scrollIntoView({block:"nearest",behavior:"smooth"})},[form?.id]);
 useEffect(()=>{const guard=(e:Event)=>{if(form)e.preventDefault()};window.addEventListener("owner-assistant-route-guard",guard);return()=>window.removeEventListener("owner-assistant-route-guard",guard)},[form]);
 const begin=(item?:OwnerStaff)=>{setError("");setStatus("");setForm(item?{id:item.id,original:item,fields:{team_name:item.team_name,person_name:item.person_name,work_type:item.work_type,enabled:item.enabled}}:{id:crypto.randomUUID(),fields:{...blank}})};
 function onSave(){
  if(!form||busy)return;
  const action:StaffAction=form.original?{action:"edit",id:form.id,fields:{...form.fields},expected_updated_at:form.original.updated_at,confirmed:true}:{action:"create",id:form.id,fields:{...form.fields},confirmed:true};
  confirm("ทีม: "+action.fields.team_name+" · ผู้รับผิดชอบ: "+action.fields.person_name,()=>void save(action),form.original?"ยืนยันแก้ข้อมูลทีม":"ยืนยันเพิ่มทีม","บันทึก");
 }
 async function save(action:StaffAction){if(inFlight.current)return;inFlight.current=true;setBusy(true);setError("");setStatus("");
  try{const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(action)});const result=await r.json();
  if(!r.ok){if(result.outcome==="conflict"&&result.staff){setStaff(old=>old.map(x=>x.id===result.staff.id?result.staff:x));setForm({id:result.staff.id,original:result.staff,fields:{...action.fields}});}throw Error(result.error??"บันทึกไม่สำเร็จ");}
  setStaff(old=>old.some(x=>x.id===result.staff.id)?old.map(x=>x.id===result.staff.id?result.staff:x):[...old,result.staff]);setStatus(result.message);setForm(null);
  window.dispatchEvent(new Event("owner-staff-changed"));
  }catch(e){setError(e instanceof Error?e.message:"บันทึกไม่ได้")}finally{setBusy(false);inFlight.current=false;}
 }
 function toggle(entry:OwnerStaff){const enabled=!entry.enabled;
  confirm((enabled?"เปิดใช้ ":"พักการใช้งาน ")+entry.team_name+" สำหรับการมอบหมายงานใหม่ โดยงานเดิมและประวัติจะยังอยู่",()=>void save({action:"edit",id:entry.id,fields:{team_name:entry.team_name,person_name:entry.person_name,work_type:entry.work_type,enabled},expected_updated_at:entry.updated_at,confirmed:true}),enabled?"เปิดใช้ทีม":"พักการใช้งานทีม","ยืนยัน");
 }
 const visible=staff.filter(x=>(kind==="all"||kind===x.work_type)&&(filter==="all"||(filter==="active")===x.enabled)&&(!q||[x.team_name,x.person_name,staffKindLabels[x.work_type]].join(" ").toLocaleLowerCase().includes(q.trim().toLocaleLowerCase())));
 return <section className="owner-staff-workspace">
  <header className="owner-staff-header"><div><h1>พนักงานและสิทธิ์</h1><p>ทะเบียนทีมและการเข้าถึงระบบหลังบ้าน</p></div>{tab==="jobs"&&<button type="button" className="owner-staff-primary" disabled={busy||loading||!!form} onClick={()=>begin()}>+ เพิ่มทีม</button>}</header>
  <div className="staff-access-tabs" role="tablist" aria-label="พนักงานและสิทธิ์"><button id="staff-jobs-tab" type="button" role="tab" aria-selected={tab==="jobs"} aria-controls="staff-jobs-panel" onClick={()=>setTab("jobs")}>ทีมผู้รับผิดชอบงาน</button><button id="staff-access-tab" type="button" role="tab" aria-selected={tab==="access"} aria-controls="staff-access-panel" disabled={!!form||busy} onClick={()=>setTab("access")}>ผู้ช่วย Owner</button></div>
  <div id="staff-jobs-panel" role="tabpanel" aria-labelledby="staff-jobs-tab" hidden={tab!=="jobs"} className="staff-jobs-panel">
  <div className="owner-staff-summary"><div><b>{staff.filter(x=>x.enabled).length}</b><span>ทีมใช้งาน</span></div><div><b>{staff.filter(x=>!x.enabled).length}</b><span>ทีมพักใช้งาน</span></div><div><b>{new Set(staff.filter(x=>x.enabled).map(x=>x.person_name)).size}</b><span>ผู้รับผิดชอบ</span></div></div>
  <p className="owner-staff-note">ทะเบียนนี้ใช้เลือกผู้รับผิดชอบในงานเท่านั้น ยังไม่สร้างบัญชีผู้ใช้หรือให้สิทธิ์เข้าใช้งานระบบแก่พนักงาน</p>
  {error&&<p className="owner-staff-error" role="alert">{error} {!form&&<button type="button" onClick={()=>void load()}>ลองใหม่</button>}</p>}
  {status&&<p className="owner-staff-status" role="status">{status}</p>}
  {form&&<form ref={editor} className="owner-staff-editor" onSubmit={e=>{e.preventDefault();onSave()}}>
    <h2>{form.original?"แก้ข้อมูลทีม":"เพิ่มทีมใหม่"}</h2>
    <div className="owner-staff-form-fields"><label>ชื่อทีม<input required maxLength={100} value={form.fields.team_name} onChange={e=>setForm(v=>v&&({...v,fields:{...v.fields,team_name:e.target.value}}))}/></label>
    <label>ผู้รับผิดชอบ<input required maxLength={100} value={form.fields.person_name} onChange={e=>setForm(v=>v&&({...v,fields:{...v.fields,person_name:e.target.value}}))}/></label>
    <label>ประเภทงาน<select value={form.fields.work_type} onChange={e=>setForm(v=>v&&({...v,fields:{...v.fields,work_type:e.target.value as StaffWorkType}}))}>{staffKinds.map(k=><option key={k} value={k}>{staffKindLabels[k]}</option>)}</select></label></div>
    <div className="owner-staff-buttons"><button type="button" disabled={busy} onClick={()=>setForm(null)}>ยกเลิก</button><button type="submit" className="owner-staff-primary" disabled={busy}>บันทึก</button></div>
  </form>}
  <div className="owner-staff-filters"><label>ค้นหาชื่อทีม/คน<input value={q} onChange={e=>setQ(e.target.value)} placeholder="เช่น ทีมตัด"/></label><label>ประเภทงาน<select value={kind} onChange={e=>setKind(e.target.value as StaffWorkType|"all")}><option value="all">ทั้งหมด</option>{staffKinds.map(k=><option key={k} value={k}>{staffKindLabels[k]}</option>)}</select></label><label>สถานะ<select value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}><option value="all">ทุกสถานะ</option><option value="active">ใช้งาน</option><option value="disabled">พักใช้งาน</option></select></label></div>
  {loading?<p role="status">กำลังโหลดทะเบียนทีม…</p>:visible.length?<div className="owner-staff-list">{staffKinds.map(k=>{const items=visible.filter(x=>x.work_type===k);return items.length>0&&<section key={k} className="owner-staff-group"><h2>{staffKindLabels[k]} <span>{items.length} ทีม</span></h2><ul>{items.map(item=><li key={item.id}><div className="owner-staff-identity"><strong>{item.team_name}</strong><span>ผู้รับผิดชอบ: {item.person_name}</span></div><span className={item.enabled?"owner-staff-active":"owner-staff-disabled"}>{item.enabled?"ใช้งาน":"พักใช้งาน"}</span><div className="owner-staff-buttons"><button type="button" disabled={busy||!!form} onClick={()=>begin(item)}>แก้ไข</button><button type="button" disabled={busy||!!form} onClick={()=>toggle(item)}>{item.enabled?"พักใช้งาน":"เปิดใช้"}</button></div></li>)}</ul></section>})}</div>:<div className="owner-staff-note">ไม่พบทีมตามตัวกรอง</div>}
  </div>
  <div id="staff-access-panel" role="tabpanel" aria-labelledby="staff-access-tab" hidden={tab!=="access"}><OwnerStaffAccessPreview/></div>
 </section>
}
