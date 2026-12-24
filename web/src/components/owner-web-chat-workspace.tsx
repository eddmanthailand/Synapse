"use client";
import {useEffect,useState,useCallback,useRef} from "react";
import Link from "next/link";
import type {Attachment} from "@/lib/web-chat/attachments";
import {senderLabel,defaultStaffName} from "@/lib/web-chat/sender";
type Customer={id:string;display_name:string;waiting:boolean};
type Message={id:string;author:string;body:string;created_at:string;sender_display_name?:string|null;sender_actor_id?:string|null};
const path="/api/admin/web-chat";
export default function WebChatInbox(){
 const [customers,setCustomers]=useState<Customer[]>([]),[selected,setSelected]=useState(""),[messages,setMessages]=useState<Message[]>([]),[historyFor,setHistoryFor]=useState(""),[body,setBody]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 const [attachments,setAttachments]=useState<Attachment[]>([]);
 const [senderName,setSenderName]=useState<string|null>(null),[savedSender,setSavedSender]=useState(defaultStaffName),[senderReady,setSenderReady]=useState(false);
 const pending=useRef<{customer:string;body:string;id:string}|null>(null);
 const active=customers.find(c=>c.id===selected);
 useEffect(()=>{const collect=(e:Event)=>{if(active)(e as CustomEvent<{accept:(r:string)=>void}>).detail.accept("web:"+active.id);};window.addEventListener("synapse-owner-room-context",collect);return()=>window.removeEventListener("synapse-owner-room-context",collect);},[active]);
 useEffect(()=>{const timer=setTimeout(()=>{const id=new URL(window.location.href).searchParams.get("customer");if(id&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))setSelected(id);},0);return()=>clearTimeout(timer);},[]);
 const refresh=useCallback(async()=>{
  try{const res=await fetch(path,{cache:"no-store"});if(!res.ok)throw Error();const listing=await res.json();const listed:Customer[]=listing.customers;setSavedSender(listing.senderName??defaultStaffName);setSenderReady(listing.senderSettingsReady===true);
  if(selected){const history=await fetch(path+"?customer="+encodeURIComponent(selected),{cache:"no-store"});if(!history.ok)throw Error();const detail=await history.json();setMessages(detail.messages);setAttachments(detail.attachments??[]);setHistoryFor(selected);if(!listed.some(c=>c.id===selected)&&detail.customer)listed.unshift(detail.customer);}setCustomers(listed);}
  catch{setStatus("ไม่สามารถโหลดแชทเว็บได้");}
 },[selected]);
 useEffect(()=>{const changed=()=>void refresh();window.addEventListener("owner-data-changed",changed);const initial=setTimeout(()=>void refresh(),0);const interval=setInterval(()=>void refresh(),5000);return()=>{clearTimeout(initial);clearInterval(interval);window.removeEventListener("owner-data-changed",changed);};},[refresh]);
 function sendManual(){
  if(!pending.current||pending.current.customer!==selected||pending.current.body!==body)
    pending.current={customer:selected,body,id:crypto.randomUUID()};
  void update("POST",{customer:selected,body,request_id:pending.current.id});
 }
 async function update(method:string,payload:object){
  setBusy(true);try{const res=await fetch(path,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});if(!res.ok)throw Error();if(method==="POST"){setBody("");pending.current=null;}if(method==="PUT")setSenderName(null);setStatus("บันทึกแล้ว");await refresh();}catch{setStatus("บันทึกไม่สำเร็จ");}finally{setBusy(false);}
 }
 return <main className="customer-catalog" style={{padding:24}}><Link href="/admin/customer-chat-preview">← กลับไปที่แชท</Link><h1>แชทเว็บของร้าน</h1><p>ข้อมูลทดสอบสำหรับเจ้าของร้าน · ไม่ใช้โควตา LINE</p><p role="status">{status}</p>
 {senderReady&&<section><label>ชื่อผู้ตอบที่ลูกค้าเห็น <input value={senderName??savedSender} onChange={e=>setSenderName(e.target.value)} maxLength={60} placeholder={defaultStaffName}/></label><button className="customer-secondary" disabled={busy||senderName===null||!senderName.trim()} onClick={()=>void update("PUT",{displayName:senderName})}>บันทึกชื่อผู้ตอบ</button><small>ชื่อที่ใช้กับข้อความใหม่เท่านั้น ประวัติเดิมไม่เปลี่ยน</small></section>}
 <div className="customer-grid">{customers.map(c=><button className="customer-secondary" key={c.id} onClick={()=>{setSelected(c.id);setMessages([]);setHistoryFor("");setBody("");}}>{c.display_name} {c.waiting?" · รอเจ้าของร้าน":" · AI Admin"}</button>)}</div>
 {selected&&!active&&<p>กำลังค้นหาแชทลูกค้า…</p>}{active&&<section><h2>{active.display_name}</h2><button className="customer-secondary" disabled={busy} onClick={()=>void update("PATCH",{customer:selected,waiting:!active.waiting})}>{active.waiting?"เปิด AI Admin กลับ":"พัก AI Admin"}</button>
 <div style={{maxHeight:450,overflowY:"auto"}}>{(historyFor===selected?messages:[]).map(m=><p key={m.id} style={{whiteSpace:"pre-wrap"}}><small>{senderLabel(m.author,m.sender_display_name)} · {new Date(m.created_at).toLocaleString("th-TH",{timeZone:"Asia/Bangkok"})}</small>{m.author==="owner"&&m.sender_actor_id&&<small title="รหัสผู้ส่งที่ระบบยืนยัน"> · ID {m.sender_actor_id}</small>}<br/>{m.body}{attachments.filter(a=>a.message_id===m.id).map(a=><span key={a.id}><br/><a href={path+"/files?id="+encodeURIComponent(a.id)}>{a.name} ↓</a></span>)}</p>)}</div>
 <textarea className="customer-field" rows={4} value={body} onChange={e=>setBody(e.target.value)} maxLength={8000} placeholder="ข้อความตอบลูกค้า"/><button className="customer-primary" disabled={busy||historyFor!==selected||!body.trim()} onClick={sendManual}>ส่งข้อความถึงลูกค้า</button></section>}
 </main>;
}
