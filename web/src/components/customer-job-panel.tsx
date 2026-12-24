"use client";
import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {JOB_STATUS_LABELS,balance,jobPhoto,type Job} from "@/lib/owner-jobs";
import {parseProductionDraftText,productionTotals} from "@/lib/owner-production-draft"; import {evidenceDownloadHref} from "@/lib/owner-job-evidence";
type SharePreview={message:string;url:string;webReady:boolean;preview:{token:string;binding:string;expires:number}|null;localOnly:boolean};
function CustomerJobShare({id}:{id:string}){
 const [data,setData]=useState<SharePreview|null>(null),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{const controller=new AbortController();setData(null);setStatus("");const load=()=>{fetch("/api/admin/owner-jobs/customer-status?job="+encodeURIComponent(id),{cache:"no-store",signal:controller.signal}).then(async r=>{if(!r.ok)throw Error("ยังไม่พร้อม");const d=await r.json();if(!controller.signal.aborted)setData(previous=>previous?.preview&&d.preview&&previous.preview.binding===d.preview.binding&&previous.preview.expires>Date.now()?{...d,preview:previous.preview}:d)}).catch(()=>{if(!controller.signal.aborted){setData(null);setStatus("อ่านสถานะสำหรับลูกค้าไม่ได้")}})};load();window.addEventListener("owner-data-changed",load);return()=>{controller.abort();window.removeEventListener("owner-data-changed",load)}},[id]);
 async function copy(){if(!data)return;try{await navigator.clipboard.writeText(data.message);setStatus("คัดลอกข้อความแล้ว")}catch{setStatus("คัดลอกไม่ได้")}}
 async function send(){if(!data?.webReady||!data.preview||busy||!window.confirm("ยืนยันส่งเฉพาะข้อความนี้เข้า Web Chat ของลูกค้าที่ผูกกับงาน?\n"+data.message))return;
  setBusy(true);setStatus("");try{const r=await fetch("/api/admin/owner-jobs/customer-status",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:data.preview.token,confirmed:true})});const d=await r.json();if(!r.ok)throw Error(d.error??"ส่งไม่สำเร็จ");setStatus(d.alreadySent?"ข้อความนี้ส่งเข้า Web Chat แล้ว (ไม่ส่งซ้ำ)":"ส่งเข้า Web Chat แล้ว");}catch(e){setStatus(e instanceof Error?e.message:"ส่งไม่สำเร็จ")}finally{setBusy(false)}
 }
 return <div className="job-preview-section"><h2>ส่งสถานะให้ลูกค้า</h2>{data?<><p className="job-preview-narrative">{data.message}</p>{data.localOnly&&<small>ลิงก์นี้เป็นเซิร์ฟเวอร์ทดสอบ ใช้ทดสอบภายในเท่านั้น</small>}<div className="customer-job-share-actions"><button type="button" className="chat-text-button" onClick={()=>void copy()}>คัดลอก</button><button type="button" className="chat-text-button" disabled={busy||!data.webReady||!data.preview||data.localOnly} onClick={()=>void send()}>ส่งเข้า Web Chat</button></div>{!data.webReady&&<small>ยังไม่มี Web Chat ที่ยืนยันแล้วสำหรับลูกค้าคนนี้</small>}</>:<p>กำลังตรวจสอบข้อมูลสำหรับลูกค้า…</p>}{status&&<p role="status">{status}</p>}</div>
}
function money(value:number|null){return value===null?"ยังไม่ระบุ":(value/100).toLocaleString("th-TH",{minimumFractionDigits:2,maximumFractionDigits:2})+" บาท";}
export function CustomerJobPanel({customerId}:{customerId:string}){
 const [jobs,setJobs]=useState<Job[]>([]),[selected,setSelected]=useState<string|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 const openButton=useRef<HTMLButtonElement|null>(null);
 const preview=jobs.find(j=>j.id===selected);
 useEffect(()=>{const controller=new AbortController();setJobs([]);setSelected(null);setLoading(true);setError("");
  async function load(){try{const response=await fetch("/api/admin/owner-jobs?"+new URLSearchParams({customer_id:customerId}),{cache:"no-store",signal:controller.signal});if(!response.ok)throw Error("อ่านงานไม่ได้");const data=await response.json();if(controller.signal.aborted)return;const rows=(data.jobs as Job[]).filter(j=>j.customer_id===customerId&&j.job_number);setJobs(rows);setSelected(id=>id&&rows.some(j=>j.id===id)?id:null);setError("");}catch{if(!controller.signal.aborted){setJobs([]);setSelected(null);setError("อ่านรายการงานของลูกค้าไม่ได้");}}finally{if(!controller.signal.aborted)setLoading(false);}}
  const refresh=()=>void load();refresh();window.addEventListener("owner-data-changed",refresh);return()=>{controller.abort();window.removeEventListener("owner-data-changed",refresh)};
 },[customerId]);
 useEffect(()=>{if(!preview)return;const listener=(e:Event)=>{(e as CustomEvent<{accept?:(job:Job)=>void}>).detail?.accept?.(preview)};window.addEventListener("synapse-owner-job-context",listener);return()=>window.removeEventListener("synapse-owner-job-context",listener)},[preview]);
 function close(){setSelected(null);openButton.current?.focus();}
 const closeButton=useRef<HTMLButtonElement|null>(null);
 useEffect(()=>{if(!selected)return;closeButton.current?.focus();document.body.classList.add("customer-job-preview-open");return()=>document.body.classList.remove("customer-job-preview-open");},[selected]);
 const photo=preview&&jobPhoto(preview); const matrix=preview&&parseProductionDraftText("ฉบับร่างรายการผลิต (ยังไม่สร้าง Job)\n"+preview.narrative);const totals=matrix&&productionTotals(matrix);const activeSteps=preview?.steps.filter(s=>!s.skipped)??[];const completed=activeSteps.filter(s=>s.done).length; const paid=preview&&balance(preview);
 return <section className="chat-info-section customer-job-panel">
  <h3>งานของลูกค้า {jobs.length?("· "+jobs.length):""}</h3>
  {loading?<p role="status">กำลังโหลดงาน…</p>:error?<p role="alert">{error}</p>:!jobs.length?<p className="chat-muted">ยังไม่มีงานที่ผูกกับลูกค้าคนนี้</p>:jobs.map(j=><div className="customer-job-row" key={j.id}>
   <div><strong>{j.job_number}</strong><small>{JOB_STATUS_LABELS[j.status]} · {j.quantity.toLocaleString("th-TH")} {j.unit}</small></div>
   <button type="button" className="chat-text-button" onClick={e=>{openButton.current=e.currentTarget;setSelected(j.id)}}>พรีวิว</button>
  </div>)}
  {preview&&createPortal(<section className="customer-job-overlay" role="region" aria-label={"พรีวิวงาน "+preview.job_number}>
   <header className="customer-job-overlay-head"><div><strong>{preview.job_number}</strong><small>{preview.customer_name}</small></div><button type="button" className="job-preview-ai" onClick={()=>window.dispatchEvent(new CustomEvent("owner-assistant-open-job",{detail:{jobId:preview.id}}))}>✦ AI ผู้ช่วย</button><button ref={closeButton} type="button" aria-label="ปิดพรีวิวงาน" onClick={close}>ปิด ×</button></header>
   <div className="customer-job-overlay-body"><CustomerJobShare key={preview.id} id={preview.id}/>
    <div className="job-preview-section"><h2>รายละเอียดงาน</h2><p><strong>{JOB_STATUS_LABELS[preview.status]}</strong> · {preview.quantity.toLocaleString("th-TH")} {preview.unit}</p><p>กำหนดส่ง: {preview.due_date||"ยังไม่ระบุ"}</p>{photo?<img className="job-preview-photo" src={evidenceDownloadHref(preview.id,photo.file.id)} alt="รูปประกอบงาน"/>:<p className="chat-muted">ยังไม่มีรูปประกอบงาน</p>}{matrix&&totals?<><strong>{matrix.name}</strong><div className="job-preview-table-wrap"><table className="job-preview-table"><thead><tr><th>{matrix.rowLabel} / {matrix.columnLabel}</th>{matrix.sizes.map(s=><th key={s}>{s}</th>)}<th>รวม</th></tr></thead><tbody>{matrix.rows.map(row=><tr key={row.color}><th>{row.color}</th>{row.quantities.map((n,i)=><td key={i}>{n}</td>)}<td>{row.quantities.reduce((a,b)=>a+b,0)}</td></tr>)}</tbody><tfoot><tr><th>รวม</th>{totals.sizes.map((n,i)=><td key={i}>{n}</td>)}<td>{totals.total}</td></tr></tfoot></table></div></>:<p className="job-preview-narrative">{preview.narrative}</p>}</div>
    <div className="job-preview-section"><h2>ขั้นตอนงาน · ข้อมูลภายใน</h2>{activeSteps.length>0&&<><p>{completed} / {activeSteps.length} ขั้นตอนเสร็จแล้ว</p><progress aria-label="ความคืบหน้างาน" max={activeSteps.length} value={completed}/></>}{!preview.steps.length?<p>ยังไม่มีขั้นตอนงาน</p>:<ol>{preview.steps.map(s=><li key={s.id}><strong>{s.step}</strong><small>{s.skipped?"ข้ามขั้นตอน":s.done?"เสร็จแล้ว":"ยังไม่เสร็จ"} · {s.assignee||"ยังไม่ระบุผู้รับผิดชอบ"}</small></li>)}</ol>}</div>
    <div className="job-preview-section"><h2>การชำระเงิน · ข้อมูลภายใน</h2><strong>{preview.total_satang===null?"ยังไม่ระบุยอดงาน":paid&&paid.due!==null&&paid.due<=0?"ชำระครบแล้ว":paid&&paid.received>0?"ชำระบางส่วน":"ยังไม่ชำระ"}</strong><p>ยอดงาน: {money(preview.total_satang)}</p><p>รับสุทธิ: {money(balance(preview).received)}</p><p>ยอดค้าง: {money(balance(preview).due)}</p>{preview.payments.map(p=><p key={p.id}>{p.date} · {money(p.amount)} · {p.verified?"ยืนยันแล้ว":"รอตรวจสอบ"}</p>)}</div>
    <div className="job-preview-section"><h2>ประวัติความคืบหน้า · ข้อมูลภายใน</h2>{preview.events.map(e=><div key={e.id}><small>{new Date(e.at).toLocaleString("th-TH")} · {e.visibility==="customer"?"สำหรับลูกค้า":"ภายในร้าน"}</small><p className="job-preview-narrative">{e.message}</p></div>)}</div>
    <a className="chat-text-button" href={"/admin/jobs-preview?job_id="+encodeURIComponent(preview.id)}>เปิดหน้าจัดการงานเต็มรูปแบบ →</a>
   </div>
  </section>,document.body)}
 </section>
}