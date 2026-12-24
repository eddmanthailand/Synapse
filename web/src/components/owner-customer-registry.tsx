"use client";
import {useEffect,useState,type FormEvent} from "react"; import {CustomerJobPanel} from "@/components/customer-job-panel";
import {ownerCustomerPath,type Customer,type ImportRow} from "@/lib/owner-customers";
import {prepareOwnerAttachment} from "@/lib/owner-assistant-files";
import {extractTabularCustomers} from "@/lib/owner-customer-import-file";
const fields=[["display_name","ชื่อลูกค้า"],["phone","เบอร์โทร"],["email","อีเมล"],["company","บริษัท"],["notes","หมายเหตุ"]] as const;
type Identity={channel:string;identity_key:string;label:string};
type Link={customer_id:string;channel:string;identity_key:string};
async function request(path:string,body?:unknown){
 const r=await fetch(ownerCustomerPath+path,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});
 const d=await r.json();if(!r.ok)throw Error(d.error||"ดำเนินการไม่สำเร็จ");return d;
}
export function OwnerCustomerRegistry(){
 const [customers,setCustomers]=useState<Customer[]>([]),[query,setQuery]=useState(""),[form,setForm]=useState<Record<string,string>>({}),[preview,setPreview]=useState<{previewId:string;rows:ImportRow[]}|null>(null),[selected,setSelected]=useState<number[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[identities,setIdentities]=useState<Identity[]>([]),[links,setLinks]=useState<Link[]>([]),[customerId,setCustomerId]=useState(""),[identity,setIdentity]=useState("");
 const [detailCustomer,setDetailCustomer]=useState<string|null>(null); const load=async()=>{const data=await request("");setCustomers(data.customers);};
 const loadLinks=async()=>{const data=await request("/link");setIdentities(data.identities);setLinks(data.links);};
 useEffect(()=>{const q=new URLSearchParams(location.search).get("q");if(q)setQuery(q.slice(0,200));void load().catch(e=>setMessage(e.message));const refresh=()=>{void load().catch(e=>setMessage(e.message));};window.addEventListener("owner-data-changed",refresh);return()=>window.removeEventListener("owner-data-changed",refresh);},[]);
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setMessage("");try{await fn();}catch(e){setMessage(e instanceof Error?e.message:"ดำเนินการไม่สำเร็จ");}finally{setBusy(false);}};
 const prepare=async(rows:unknown)=>{const data=await request("/import",{mode:"preview",rows});setPreview(data);setSelected(data.rows.filter((r:ImportRow)=>r.status==="new").map((r:ImportRow)=>r.index));};
 const create=(e:FormEvent)=>{e.preventDefault();void run(()=>prepare([form]));};
 const importFile=(file:File)=>void run(async()=>{const attachment=await prepareOwnerAttachment(file);if(attachment.kind!=="text")throw Error("กรุณาใช้ Excel หรือ CSV");await prepare(extractTabularCustomers(file.name,attachment.text));});
 const confirm=()=>void run(async()=>{if(!preview)return;const data=await request("/import",{mode:"confirm",previewId:preview.previewId,indices:selected,confirmed:true});setPreview(null);setForm({});setMessage("เพิ่มลูกค้าแล้ว "+data.customers.length+" รายการ");await load();});
 const link=()=>void run(async()=>{const i=identities.find(i=>i.channel+":"+i.identity_key===identity);if(!i||!customerId)return;
  await request("/link",{customerId,channel:i.channel,identityKey:i.identity_key,confirmed:true});setMessage("เชื่อมตัวตนแล้ว");setIdentity("");await loadLinks();});
 return <section className="space-y-4 rounded-xl border border-current/15 p-4">
  <h2 className="text-lg font-semibold">ทะเบียนลูกค้า</h2>
  <p className="text-sm opacity-80">เพิ่มลูกค้าเก่า ลูกค้าติดต่อทางโทรศัพท์ หรือนำเข้าจากเอกสารโดยไม่ต้องทักแชตก่อน</p>
  <input aria-label="ค้นหาลูกค้า" placeholder="ค้นหาชื่อ บริษัท เบอร์โทร หรืออีเมล" value={query} onChange={e=>setQuery(e.target.value)} className="w-full rounded border border-current/20 bg-transparent p-2"/>
  <ul className="max-h-72 overflow-y-auto space-y-2">{customers.filter(c=>[c.display_name,c.phone,c.email,c.company].some(v=>v?.toLowerCase().includes(query.toLowerCase()))).map(c=><li key={c.id} className="rounded border border-current/15 p-2"><button type="button" className="font-semibold text-left underline-offset-4 hover:underline" aria-expanded={detailCustomer===c.id} onClick={()=>setDetailCustomer(id=>id===c.id?null:c.id)}>{c.display_name} · ดูข้อมูล</button><p className="text-sm opacity-80">{[c.company,c.phone,c.email].filter(Boolean).join(" · ")}</p>{links.filter(l=>l.customer_id===c.id).map(l=><span className="text-xs mr-2" key={l.channel+l.identity_key}>{l.channel==="line"?"LINE":"เว็บแชต"} ✓</span>)}{detailCustomer===c.id&&<CustomerJobPanel key={c.id} customerId={c.id}/>}</li>)}</ul>
  <form onSubmit={create} className="grid gap-2 md:grid-cols-2">
   {fields.map(([key,label])=><label key={key} className="text-sm">{label}<input required={key==="display_name"} value={form[key]||""} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} className="block w-full rounded border border-current/20 bg-transparent p-2"/></label>)}
   <button disabled={busy} className="rounded bg-emerald-800 text-white p-2">ตรวจสอบก่อนเพิ่มลูกค้า</button>
  </form>
  <label className="block text-sm">นำเข้าจาก Excel, CSV หรือ TSV<input type="file" accept=".xlsx,.csv,.tsv" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)importFile(file);e.target.value="";}} className="block w-full mt-2"/></label>
  <p className="text-sm opacity-80">PDF หรือเอกสารที่ไม่มีหัวคอลัมน์: แนบใน AI ผู้ช่วยและสั่งให้เสนอรายการลูกค้าเพื่อตรวจสอบก่อนบันทึก</p>
  {preview&&<div className="space-y-2 rounded border border-current/20 p-3">
   <h3 className="font-semibold">ตรวจข้อมูลซ้ำก่อนบันทึก</h3>
   {preview.rows.map(r=><label key={r.index} className="block border-b border-current/10 p-2"><input type="checkbox" disabled={busy||r.status!=="new"} checked={selected.includes(r.index)} onChange={e=>setSelected(s=>e.target.checked?[...s,r.index]:s.filter(i=>i!==r.index))}/> {r.customer.display_name} · {r.reason}<span className="block text-xs opacity-80">{[r.customer.company,r.customer.phone,r.customer.email].filter(Boolean).join(" · ")} {r.matches.length?" · ข้อมูลเดิม "+customers.filter(c=>r.matches.includes(c.id)).map(c=>c.display_name).join(", "):""}</span></label>)}
   <p className="text-sm">รายการที่ซ้ำหรือไม่แน่ใจจะไม่ถูกบันทึกหรือรวมอัตโนมัติ</p>
   <button type="button" disabled={busy||!selected.length} onClick={confirm} className="rounded bg-emerald-800 text-white p-2">ยืนยันเพิ่ม {selected.length} รายการ</button> <button type="button" onClick={()=>setPreview(null)}>ยกเลิก</button>
  </div>}
  <details className="space-y-2">
   <summary>เชื่อมข้อมูลกับ LINE / เว็บแชตที่ยืนยันแล้ว</summary>
   <button disabled={busy} onClick={()=>void run(loadLinks)} className="rounded border p-2">โหลดช่องทางที่ยืนยันแล้ว</button>
   <label className="block text-sm">ลูกค้าเดิม<select className="block w-full p-2 rounded border bg-transparent" value={customerId} onChange={e=>setCustomerId(e.target.value)}><option value="">เลือกลูกค้า</option>{customers.map(c=><option key={c.id} value={c.id}>{c.display_name}</option>)}</select></label>
   <label className="block text-sm">ช่องทาง<select className="block w-full p-2 rounded border bg-transparent" value={identity} onChange={e=>setIdentity(e.target.value)}><option value="">เลือกตัวตน</option>{identities.filter(i=>!links.some(l=>l.channel===i.channel&&l.identity_key===i.identity_key)).map(i=><option key={i.channel+i.identity_key} value={i.channel+":"+i.identity_key}>{i.channel==="line"?"LINE":"เว็บ"} · {i.label}</option>)}</select></label>
   <p className="text-sm">ตรวจสอบว่าเป็นบุคคลเดียวกันก่อนยืนยัน ระบบจะไม่เชื่อมจากชื่อที่ตรงกันเอง</p>
   <button disabled={busy||!customerId||!identity} onClick={link} className="rounded bg-emerald-800 text-white p-2">ยืนยันเชื่อมลูกค้า</button>
  </details>
  {message&&<p role="status" className="text-sm">{message}</p>}
 </section>;
}
