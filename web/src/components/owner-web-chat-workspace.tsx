"use client";
import {useEffect,useState,useCallback,useRef} from "react";
import Link from "next/link";
import {CustomerChatProfile,useChatNames,ChatManagerLink} from "@/components/customer-chat/customer-chat-profile";
import type {Attachment} from "@/lib/web-chat/attachments";
import {senderLabel,defaultStaffName} from "@/lib/web-chat/sender";
type Customer={id:string;display_name:string;waiting:boolean};
type Message={id:string;author:string;body:string;created_at:string;sender_display_name?:string|null;sender_actor_id?:string|null};
const path="/api/admin/web-chat";
export default function WebChatInbox(){
 const [customers,setCustomers]=useState<Customer[]>([]),[selected,setSelected]=useState(""),[messages,setMessages]=useState<Message[]>([]),[historyFor,setHistoryFor]=useState(""),[body,setBody]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 const [attachments,setAttachments]=useState<Attachment[]>([]);
 const [savedSender,setSavedSender]=useState(defaultStaffName),[senderReady,setSenderReady]=useState(false),[senderVersion,setSenderVersion]=useState<string|null>(null);
 const [query,setQuery]=useState(""),[filter,setFilter]=useState("all"),[profileOpen,setProfileOpen]=useState(true),[mobilePane,setMobilePane]=useState<"list"|"chat"|"profile">("list");
 const scrollRef=useRef<HTMLDivElement>(null);
 const pending=useRef<{customer:string;body:string;id:string}|null>(null);
 const active=customers.find(c=>c.id===selected);
 const names=useChatNames("web",customers.map(c=>c.id));
 const name=(c:Customer)=>names[c.id]??c.display_name;
 useEffect(()=>{const collect=(e:Event)=>{if(active)(e as CustomEvent<{accept:(r:string)=>void}>).detail.accept("web:"+active.id);};window.addEventListener("synapse-owner-room-context",collect);return()=>window.removeEventListener("synapse-owner-room-context",collect);},[active]);
 useEffect(()=>{const timer=setTimeout(()=>{const id=new URL(window.location.href).searchParams.get("customer");if(id&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)){setSelected(id);setMobilePane("chat");}},0);return()=>clearTimeout(timer);},[]);
 const refresh=useCallback(async()=>{
  try{const res=await fetch(path,{cache:"no-store"});if(!res.ok)throw Error();const listing=await res.json();const listed:Customer[]=listing.customers;setSavedSender(listing.senderName??defaultStaffName);setSenderReady(listing.senderSettingsReady===true);setSenderVersion(listing.senderVersion??null);
  if(selected){const history=await fetch(path+"?customer="+encodeURIComponent(selected),{cache:"no-store"});if(!history.ok)throw Error();const detail=await history.json();setMessages(detail.messages);setAttachments(detail.attachments??[]);setHistoryFor(selected);if(!listed.some(c=>c.id===selected)&&detail.customer)listed.unshift(detail.customer);}setCustomers(listed);}
  catch{setStatus("ไม่สามารถโหลดแชทเว็บได้");}
 },[selected]);
 useEffect(()=>{const changed=()=>void refresh();window.addEventListener("owner-data-changed",changed);const initial=setTimeout(()=>void refresh(),0);const interval=setInterval(()=>void refresh(),5000);return()=>{clearTimeout(initial);clearInterval(interval);window.removeEventListener("owner-data-changed",changed);};},[refresh]);
 function sendManual(){
  if(!pending.current||pending.current.customer!==selected||pending.current.body!==body)
    pending.current={customer:selected,body,id:crypto.randomUUID()};
  void update("POST",{customer:selected,body,request_id:pending.current.id});
 }
 useEffect(()=>{if(status!=="บันทึกแล้ว")return;const timer=window.setTimeout(()=>setStatus(""),2200);return()=>window.clearTimeout(timer)},[status]);
 async function update(method:string,payload:object){
  setStatus("");setBusy(true);try{const res=await fetch(path,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});if(!res.ok)throw Error();if(method==="POST"){setBody("");pending.current=null;}setStatus("บันทึกแล้ว");await refresh();}catch{setStatus("บันทึกไม่สำเร็จ");}finally{setBusy(false);}
 }
 const care=(c:Customer)=>c.waiting?"waiting":"ai";
 const careLabel=(c:Customer)=>c.waiting?"รอแอดมิน":"AI ดูแล";
 const filtered=customers.filter(c=>(filter==="all"||filter===care(c))&&[name(c),c.display_name].some(v=>v.toLowerCase().includes(query.toLowerCase())));
 const thread=historyFor===selected?messages:[];
 const latestAI=thread.filter(m=>m.author==="ai"&&m.body).slice(-1)[0];
 useEffect(()=>{if(scrollRef.current)scrollRef.current.scrollTop=scrollRef.current.scrollHeight},[selected,thread.length]);
 function select(c:Customer){if(selected!==c.id){setSelected(c.id);setMessages([]);setHistoryFor("");setBody("");setStatus("");}setMobilePane("chat");setProfileOpen(true);}
 return <div className="customer-chat-workspace live-customer-chat" data-chat-channel="web">
  <header className="chat-workspace-heading"><div><h1>ลูกค้าและ Chat</h1><span className="chat-demo-label">Synapse Test</span></div><button className="chat-text-button" disabled={busy} onClick={()=>void refresh()}>↻ รีเฟรช</button></header>
  <div className="chat-workspace-tabs"><nav aria-label="เมนูลูกค้าและ Chat"><button aria-pressed={true}>Chat</button><button aria-pressed={false} onClick={()=>{location.href="/admin/customer-chat-preview?view=customers";}}>ลูกค้า</button></nav><div className="chat-totals"><span><strong>{customers.length}</strong> ลูกค้าในประวัติที่โหลด</span></div></div>
  {status&&<div className="chat-notice chat-floating-notice" role="status"><span>{status}</span><button type="button" aria-label="ปิดข้อความแจ้งเตือน" onClick={()=>setStatus("")}>×</button></div>}
  <div className={"chat-layout live-chat-layout"+(!profileOpen?" profile-hidden":"")} data-mobile-pane={mobilePane}>
   <aside className="chat-inbox" aria-label="กล่องข้อความ">
    <div className="chat-inbox-toolbar"><div className="chat-panel-heading"><h2>กล่องข้อความ</h2><span className="chat-tag">{filtered.length} รายการ</span></div>
     <input aria-label="ค้นหา Chat" placeholder="ค้นหาลูกค้า…" value={query} onChange={e=>setQuery(e.target.value)}/>
     <div className="chat-filter-row"><Link className="chat-text-button" href="/admin/customer-chat-preview">LINE OA</Link><button aria-pressed={true} disabled>Web Chat</button></div>
     <label className="chat-care-filter"><span>สถานะผู้ดูแล</span><select aria-label="กรองสถานะผู้ดูแล" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">ทั้งหมด</option><option value="ai">AI ดูแล</option><option value="waiting">รอแอดมิน</option></select></label>
    </div><div className="chat-inbox-items">{filtered.map(c=><button className="chat-inbox-item" key={c.id} aria-pressed={selected===c.id} onClick={()=>select(c)}><span className="chat-inbox-copy"><span className="chat-inbox-name">{name(c)}</span><span className="chat-inbox-meta"><span className="chat-channel">Web Chat</span><span className={"chat-care-badge "+care(c)}>{careLabel(c)}</span></span></span></button>)}{!filtered.length&&<p className="chat-empty">ไม่พบลูกค้า</p>}</div>
   </aside>
   <section className="chat-thread" aria-label="ห้อง Chat">
    <header className="chat-thread-heading live-chat-heading"><button className="chat-mobile-back chat-text-button" aria-label="กลับกล่องข้อความ" title="กลับกล่องข้อความ" onClick={()=>setMobilePane("list")}>←</button><div className="chat-thread-name"><strong>{active?name(active):"เลือกห้อง Chat"}</strong></div><button className="chat-profile-toggle" aria-pressed={profileOpen} onClick={()=>setProfileOpen(v=>!v)}>ข้อมูลลูกค้า</button><button className="chat-profile-toggle-mobile chat-text-button" onClick={()=>{setProfileOpen(true);setMobilePane("profile")}}>ข้อมูลลูกค้า</button>{active&&<div className="chat-thread-controls"><ChatManagerLink channel="web" identity={active.id}/><button type="button" className="chat-ai-switch" role="switch" aria-label="เปิด/ปิด AI Web Chat" aria-checked={!active.waiting} disabled={busy} onClick={()=>void update("PATCH",{customer:selected,waiting:!active.waiting})}><span>AI</span><i aria-hidden="true"/><span>{active.waiting?"ปิด":"เปิด"}</span></button></div>}</header>
    <div ref={scrollRef} className="chat-message-area">{thread.map(m=><div key={m.id} className={"chat-message "+(m.author==="customer"?"incoming":"outgoing")}><div className="chat-message-author">{m.author==="customer"?(active?name(active):"ลูกค้า"):senderLabel(m.author,m.sender_display_name)}</div><p>{m.body}{attachments.filter(a=>a.message_id===m.id).map(a=><span key={a.id}><br/><a href={path+"/files?id="+encodeURIComponent(a.id)}>{a.name} ↓</a></span>)}</p><small>{new Date(m.created_at).toLocaleString("th-TH",{timeZone:"Asia/Bangkok"})}{m.author==="owner"&&m.sender_actor_id&&<span title="รหัสผู้ส่งที่ระบบยืนยัน"> · ID {m.sender_actor_id}</span>}</small></div>)}{!thread.length&&<p className="chat-empty">{selected&&!active?"กำลังค้นหาแชทลูกค้า…":"ยังไม่มีข้อความในห้องนี้"}</p>}</div>
    <form className="chat-composer" onSubmit={e=>{e.preventDefault();if(active&&historyFor===selected&&body.trim()&&!busy)sendManual()}}><div className="chat-compose-box"><textarea aria-label="พิมพ์ข้อความจริง" placeholder="ข้อความตอบลูกค้า" value={body} onChange={e=>setBody(e.target.value)} maxLength={8000} disabled={!active||busy||historyFor!==selected}/><button type="submit" className="pin-primary" disabled={!active||busy||historyFor!==selected||!body.trim()}>ส่งข้อความถึงลูกค้า</button></div><small>ไม่ใช้โควตา LINE · ข้อความของ Owner ไม่หัก AI Credit</small></form>
   </section>
   {profileOpen&&<div className="chat-profile-wrap"><button className="chat-mobile-back chat-text-button" onClick={()=>setMobilePane("chat")}>← กลับ Chat</button><aside className="chat-profile" aria-label="ข้อมูลลูกค้า">{active?<CustomerChatProfile key={active.id} channel="web" identity={active.id} sourceName={active.display_name} displayName={name(active)} aiRecent={latestAI?{text:latestAI.body,at:latestAI.created_at}:undefined} sender={senderReady?{name:savedSender,version:senderVersion}:undefined}/>:<><h2>ข้อมูลลูกค้า</h2><p className="chat-muted">เลือกลูกค้าเพื่อดูข้อมูล</p></>}</aside></div>}
  </div>
 </div>;
}