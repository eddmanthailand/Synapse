"use client";
import {useEffect,useState,useCallback} from "react";
import Link from "next/link"; import {CustomerJobPanel} from "@/components/customer-job-panel";
import type {OpenQuote} from "@/lib/chat-quote-requests";
import {validLineManagerLink,type ChatChannel,type ChatProfile,type ChatProfileField} from "@/lib/owner-chat-profile";
const path="/api/admin/owner-customers/chat-profile";
export function useChatNames(channel:ChatChannel,ids:string[]){
 const [names,setNames]=useState<Record<string,string>>({}),[revision,setRevision]=useState(0);
 const keys=[...new Set(ids)].slice(0,200).join(",");
 useEffect(()=>{const fn=()=>setRevision(v=>v+1);window.addEventListener("owner-data-changed",fn);return()=>window.removeEventListener("owner-data-changed",fn)},[]);
 useEffect(()=>{if(!keys){setNames({});return}const controller=new AbortController(),params=new URLSearchParams({channel});keys.split(",").forEach(k=>params.append("key",k));fetch(path+"?"+params,{cache:"no-store",signal:controller.signal}).then(r=>r.ok?r.json():Promise.reject()).then(d=>setNames(d.names??{})).catch(()=>{});return()=>controller.abort()},[channel,keys,revision]);
 return names;
}
export function ChatManagerLink({channel,identity}:{channel:ChatChannel;identity:string}){
 const [link,setLink]=useState<{identity:string;url:string}|null>(null);
 useEffect(()=>{const controller=new AbortController();const load=()=>{if(!identity)return;fetch(path+"?"+new URLSearchParams({channel,identity}),{cache:"no-store",signal:controller.signal}).then(r=>r.ok?r.json():Promise.reject()).then(d=>{if(!controller.signal.aborted)setLink(d.managerLink?{identity,url:d.managerLink}:null)}).catch(()=>{if(!controller.signal.aborted)setLink(null)})};load();window.addEventListener("owner-data-changed",load);return()=>{controller.abort();window.removeEventListener("owner-data-changed",load)}},[channel,identity]);
 return link?.identity===identity?<a className="chat-text-button chat-oa-open" href={link.url} target="_blank" rel="noopener noreferrer">เปิด LINE OA ↗</a>:null;
}
function ChatQuoteStatus({channel,identity}:{channel:ChatChannel;identity:string}){
 const [data,setData]=useState<{ready:boolean;requests:OpenQuote[];history?:OpenQuote[]}|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const endpoint="/api/admin/owner-customers/quote-requests";
 const load=useCallback(async(signal?:AbortSignal)=>{const r=await fetch(endpoint+"?"+new URLSearchParams({channel,identity}),{cache:"no-store",signal});if(r.ok){const value=await r.json();if(!signal?.aborted)setData(value)}},[channel,identity]);
 useEffect(()=>{const c=new AbortController();const refresh=()=>void load(c.signal).catch(()=>{});refresh();const timer=window.setInterval(refresh,10000);window.addEventListener("owner-data-changed",refresh);return()=>{c.abort();clearInterval(timer);window.removeEventListener("owner-data-changed",refresh)}},[load]);
 async function change(q:OpenQuote,next:"pending"|"resolved"|"cancelled"){
  if(!data?.ready||busy||!window.confirm("ยืนยันเปลี่ยนสถานะคำขอประเมินราคา?"))return;setBusy(true);setStatus("");
  try{const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({channel,identityKey:identity,sourceId:q.source_id,expected:q.status,status:next,confirmed:true})});const result=await r.json();if(!r.ok||!result.ok)throw Error(result.error??"บันทึกไม่สำเร็จ");await load();window.dispatchEvent(new Event("owner-data-changed"))}catch(e){setStatus(e instanceof Error?e.message:"บันทึกไม่สำเร็จ")}finally{setBusy(false)}
 }
 if(!data||(!data.requests.length&&!data.history?.length))return null;
 const pending=data.requests.filter(q=>q.status==="pending").length;
 return <details className="chat-info-section chat-profile-details chat-quote-requests"><summary>{pending?"รอประเมินราคา · "+pending+" รายการ":data.requests.length?"พบคำขอประเมินราคาเดิม · รอตรวจสถานะ":"ประวัติคำขอประเมินราคา"}</summary>{data.requests.map(q=><div key={q.source_id}><small>#{q.source_id.slice(-8)} · {q.status==="pending"?"รอเจ้าของร้าน":"ยังไม่ยืนยันสถานะ"} · {new Date(q.requested_at).toLocaleDateString("th-TH")}</small><p>{q.body}</p>{data.ready&&<div className="chat-quote-actions"><button type="button" className="chat-text-button" disabled={busy} onClick={()=>void change(q,"resolved")}>ประเมินแล้ว</button><button type="button" className="chat-text-button" disabled={busy} onClick={()=>void change(q,"cancelled")}>ยกเลิกคำขอ</button></div>}</div>)}{data.history?.length? <details><summary>ประวัติที่ปิดแล้ว · {data.history.length} รายการ</summary>{data.history.map(q=><div key={q.source_id}><small>#{q.source_id.slice(-8)} · {q.status==="cancelled"?"ยกเลิกแล้ว":"ประเมินแล้ว"}</small><p>{q.body}</p></div>)}</details>:null}{!data.ready&&<small>ยังไม่เปิดการบันทึกสถานะถาวร</small>}{status&&<p role="status">{status}</p>}</details>;
}
const labels:Record<ChatProfileField,string>={display_name:"ชื่อลูกค้า",phone:"เบอร์โทร",email:"อีเมล",company:"บริษัท",notes:"หมายเหตุ"};
type SenderSetting={name:string;version:string|null};
type DraftValue={text:string;expected:string|null};
export function CustomerChatProfile({channel,identity,sourceName,displayName,sender,aiRecent}:{channel:ChatChannel;identity:string;sourceName:string;displayName:string;sender?:SenderSetting;aiRecent?:{text:string;at:string}}){
 const [profile,setProfile]=useState<ChatProfile|null>(null),[draft,setDraft]=useState<Partial<Record<ChatProfileField,DraftValue>>>({}),[managerDraft,setManagerDraft]=useState<DraftValue|null>(null),[senderDraft,setSenderDraft]=useState<{text:string;base:SenderSetting}|null>(null),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 const load=useCallback(async(signal?:AbortSignal)=>{
  const r=await fetch(path+"?"+new URLSearchParams({channel,identity}),{cache:"no-store",signal});if(!r.ok)throw Error("ยังอ่านทะเบียนลูกค้าไม่ได้");const d=await r.json();if(!signal?.aborted)setProfile(d);
 },[channel,identity]);
 useEffect(()=>{setProfile(null);setDraft({});setManagerDraft(null);setSenderDraft(null);setStatus("");const controller=new AbortController();const refresh=()=>void load(controller.signal).catch(()=>{if(!controller.signal.aborted)setStatus("ยังอ่านทะเบียนลูกค้าไม่ได้")});refresh();window.addEventListener("owner-data-changed",refresh);return()=>{controller.abort();window.removeEventListener("owner-data-changed",refresh)}},[load]);
 useEffect(()=>{if(status!=="บันทึกแล้ว")return;const timer=window.setTimeout(()=>setStatus(""),2200);return()=>window.clearTimeout(timer)},[status]);
 const c=profile?.customer;
 const changes=(Object.keys(draft) as ChatProfileField[]).flatMap(field=>{const entry=draft[field]!;const text=entry.text.trim();const value=field==="display_name"?text:text||null;return value===entry.expected?[]:[{field,expected:entry.expected,value}]});
 const senderChanged=!!senderDraft&&senderDraft.text.trim()!==senderDraft.base.name;
 const managerValue=managerDraft?.text.trim()||null,managerChanged=!!managerDraft&&managerValue!==managerDraft.expected;
 const dirty=changes.length>0||senderChanged||managerChanged;
 useEffect(()=>{const guard=(event:Event)=>{if(dirty||busy)event.preventDefault()};window.addEventListener("owner-assistant-route-guard",guard);return()=>window.removeEventListener("owner-assistant-route-guard",guard)},[dirty,busy]);
 const valid=changes.every(x=>x.field!=="display_name"||!!x.value)&&(!senderChanged||!!senderDraft?.text.trim())&&(!managerChanged||managerValue===null||!!validLineManagerLink(managerValue));
 async function saveAll(){
  if(busy||!dirty||!valid||(!c&&(changes.length||managerChanged)))return;
  const lines=changes.map(x=>labels[x.field]+": "+(x.expected??"ยังไม่ได้บันทึก")+" → "+(x.value??"ยังไม่ได้บันทึก"));
  if(managerChanged&&managerDraft)lines.push("ลิงก์ห้อง LINE OA: "+(managerDraft.expected??"ยังไม่ได้บันทึก")+" → "+(managerValue??"นำลิงก์ออก")+" (ยืนยันว่าเป็นห้องของลูกค้าคนนี้จริง)");
  if(senderChanged&&senderDraft)lines.unshift("ชื่อผู้ตอบ: "+senderDraft.base.name+" → "+senderDraft.text.trim());
  if(!window.confirm("ยืนยันบันทึกการเปลี่ยนแปลงต่อไปนี้?\n"+lines.join("\n")))return;
  setBusy(true);setStatus("");let saved=0;
  try{
   for(const x of changes){
    const r=await fetch(path,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({channel,identityKey:identity,customerId:c!.id,field:x.field,expectedValue:x.expected,value:x.value,confirmed:true})});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error??"บันทึกไม่สำเร็จ");
    setProfile(d.profile);setDraft(v=>{const next={...v};delete next[x.field];return next});saved++;
   }
   if(managerChanged&&managerDraft){
    const r=await fetch(path,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({channel,identityKey:identity,customerId:c!.id,field:"line_manager_url",expectedValue:managerDraft.expected,value:managerValue,confirmed:true})});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error??"บันทึกลิงก์ LINE OA ไม่สำเร็จ");setProfile(d.profile);setManagerDraft(null);saved++;
   }
   if(senderChanged&&senderDraft){
    const r=await fetch("/api/admin/web-chat",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({displayName:senderDraft.text.trim(),expectedUpdatedAt:senderDraft.base.version})});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error??"บันทึกชื่อผู้ตอบไม่สำเร็จ");
    setSenderDraft(null);saved++;
   }
   setStatus("บันทึกแล้ว");
  }catch(e){setStatus((saved?"บันทึกแล้ว "+saved+" รายการ · ":"")+(e instanceof Error?e.message:"บันทึกไม่สำเร็จ"))}
  finally{if(saved)window.dispatchEvent(new Event("owner-data-changed"));setBusy(false)}
 }
 function field(field:ChatProfileField){
  const saved=c?.[field],value=draft[field]?.text??saved??"",multiline=field==="notes";
  const change=(text:string)=>setDraft(v=>({...v,[field]:{text,expected:v[field]?v[field]!.expected:saved??null}}));
  return <div className="chat-crm-field" key={field}><label><span>{labels[field]}</span>{multiline?<textarea value={value} placeholder="ยังไม่ได้บันทึก" aria-label={labels[field]} maxLength={1000} disabled={!c||busy} onChange={e=>change(e.target.value)}/>:<input value={value} placeholder="ยังไม่ได้บันทึก" aria-label={labels[field]} maxLength={field==="email"?254:200} disabled={!c||busy} onChange={e=>change(e.target.value)}/>}</label></div>
 }
 return <div className="chat-crm-profile">
  <div className="chat-panel-heading chat-profile-header"><h2>ข้อมูลลูกค้า</h2><strong>{displayName}</strong><button type="button" className="pin-primary chat-profile-save" aria-label="บันทึกข้อมูลลูกค้า" disabled={!dirty||!valid||busy} onClick={()=>void saveAll()}>{busy?"กำลังบันทึก…":"บันทึก"}</button></div>
  {(sender||channel==="line")&&<section className="chat-info-section chat-contact-row chat-channel-sender-row">{sender?<label className="chat-sender-label" htmlFor={"chat-sender-"+identity}>ชื่อผู้ตอบ</label>:<span className="chat-channel-box" aria-label="ช่องทางที่ติดต่อ">LINE OA</span>}{sender&&<input id={"chat-sender-"+identity} aria-label="ชื่อผู้ตอบที่ลูกค้าเห็น" title="ชื่อผู้ตอบที่ลูกค้าเห็น" value={senderDraft?.text??sender.name} disabled={busy} maxLength={60} placeholder="ชื่อผู้ตอบ" onChange={e=>setSenderDraft(v=>({text:e.target.value,base:v?.base??sender}))}/>}</section>}
  <details className="chat-info-section chat-profile-details chat-identity-details"><summary><span>การผูกบัญชี</span><span className="chat-identity-state">{profile?c?profile.channels.map(s=>s==="line"?"LINE ✓":"Web ✓").join(" · "):"ยังไม่เชื่อม":"กำลังตรวจ…"}</span></summary><p>ชื่อโปรไฟล์ {channel==="line"?"LINE":"Web Chat"}: {sourceName||"ยังไม่ได้บันทึก"}</p>{profile&&<p>{c?"เชื่อมทะเบียนลูกค้าแล้ว":"ยังไม่เชื่อมทะเบียนลูกค้า"}</p>}{profile?.channels.includes("line")&&<div className="chat-crm-field"><label><span>ลิงก์ห้อง LINE OA</span><input aria-label="ลิงก์ห้อง LINE OA" value={managerDraft?.text??profile.managerStoredLink??""} disabled={!profile.managerLinkReady||busy} placeholder={profile.managerLink?"มีลิงก์ทดสอบ":"วางลิงก์จาก LINE OA Manager"} maxLength={200} onChange={e=>setManagerDraft(v=>({text:e.target.value,expected:v?v.expected:profile.managerStoredLink??null}))}/></label><small>{profile.managerLinkReady?"เปิดตรวจว่าเป็นห้องของลูกค้าคนนี้ก่อนบันทึก":"ยังไม่ได้เปิดการบันทึกลิงก์ถาวร"}</small>{managerValue&&validLineManagerLink(managerValue)&&<a href={managerValue} target="_blank" rel="noopener noreferrer">ตรวจสอบห้อง ↗</a>}</div>}{profile&&!c&&<Link className="chat-text-button" href="/admin/customer-chat-preview?view=customers">เชื่อมทะเบียนลูกค้า</Link>}</details>
  <ChatQuoteStatus key={identity} channel={channel} identity={identity}/>{c&&<CustomerJobPanel key={c.id} customerId={c.id}/>}
  <section className="chat-info-section chat-crm-fields">{(["display_name","phone","email","company"] as const).map(field)}</section>
  <details className="chat-info-section chat-profile-details"><summary>สรุปจาก AI</summary>{aiRecent&&<div><small>ข้อความล่าสุดที่ AI ตอบ · {new Date(aiRecent.at).toLocaleString("th-TH",{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Bangkok"})}</small><p>{aiRecent.text}</p></div>}<p className="chat-muted">ยังไม่มีสรุปข้อมูลลูกค้าที่ AI บันทึกแยกไว้</p></details>
  <details className="chat-info-section chat-profile-details"><summary>หมายเหตุ Owner</summary>{field("notes")}</details>
  {status&&<div className="chat-notice chat-floating-notice" role="status"><span>{status}</span><button type="button" aria-label="ปิดข้อความแจ้งเตือน" onClick={()=>setStatus("")}>×</button></div>}
 </div>;
}
