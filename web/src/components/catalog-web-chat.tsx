"use client";
import {useEffect,useState} from "react";
type Message={id:string;author:string;body:string;created_at:string};
const path="/api/catalog/web-chat";
const draftKey="synapse-web-chat-quote";
export function CatalogWebChat({name,onClose,quote,chatUrl}:{name:string;onClose:()=>void;quote:string;chatUrl:string|null}){
 const [messages,setMessages]=useState<Message[]>([]),[text,setText]=useState(quote),[status,setStatus]=useState("กำลังโหลด…"),[logged,setLogged]=useState(false),[waiting,setWaiting]=useState(false),[busy,setBusy]=useState(false);
 async function refresh(){
  try{
   const res=await fetch(path,{cache:"no-store"});if(res.status===401){setMessages([]);setLogged(false);setStatus("เข้าสู่ระบบด้วย LINE เพื่อเก็บประวัติแชทของคุณ");return;}
   if(!res.ok)throw Error("unavailable");
   const data=await res.json();setMessages(data.messages);setWaiting(data.waiting);setLogged(true);setStatus("");
  }catch{setLogged(false);setStatus("แชทไม่พร้อมใช้งานในขณะนี้ กรุณาลองใหม่หรือติดต่อร้านทาง LINE");}
 }
 useEffect(()=>{const initial=setTimeout(()=>{try{const pending=sessionStorage.getItem(draftKey);if(pending)setText(pending);}catch{}void refresh();},0);const timer=setInterval(()=>void refresh(),5000);return()=>{clearTimeout(initial);clearInterval(timer);};},[]);
 useEffect(()=>{const update=setTimeout(()=>{if(quote){setText(quote);try{sessionStorage.setItem(draftKey,quote);}catch{}}},0);return()=>clearTimeout(update);},[quote]);
 async function send(){
  if(!text.trim()||busy||!logged)return;
  setBusy(true);setStatus("กำลังส่ง…");
  try{
   const res=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:crypto.randomUUID(),body:text})});
   if(!res.ok){setStatus(res.status===429?"ส่งข้อความบ่อยเกินไป กรุณารอสักครู่":"ยังส่งข้อความไม่สำเร็จ");return;}
   setText("");try{sessionStorage.removeItem(draftKey);}catch{}await refresh();
  }catch{setStatus("ยังไม่ยืนยันว่าข้อความส่งสำเร็จ โปรดตรวจประวัติก่อนลองใหม่");}finally{setBusy(false);}
 }
 return <aside className="customer-chat-panel" role="dialog" aria-label="คุยกับ AI Admin">
  <header><div><strong>✦ AI Admin</strong><small>{name} · แชทกับร้าน</small></div><button className="customer-secondary" onClick={onClose}>ปิด</button></header>
  <div className="customer-chat-body" aria-live="polite">
   <p className="customer-note">สวัสดีค่ะ เลือกสินค้าหรือสอบถามรายละเอียดได้เลยนะคะ</p>
   {messages.map(m=><div key={m.id} className="customer-note" style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",textAlign:m.author==="customer"?"right":"left"}}><small>{m.author==="customer"?"คุณ":m.author==="owner"?"เจ้าของร้าน":m.author==="system"?"ระบบ":"AI Admin"}</small><p>{m.body}</p></div>)}
   {waiting&&<p>เจ้าของร้านกำลังตรวจสอบรายละเอียด คุณสามารถฝากข้อความเพิ่มเติมได้ค่ะ</p>}
   {status&&<p role="status">{status}</p>}
   {!logged&&<a className="customer-primary" href={path+"/login"} onClick={()=>{try{if(text)sessionStorage.setItem(draftKey,text);}catch{}}}>เข้าสู่ระบบด้วย LINE</a>}
  </div>
  <footer><label className="customer-field">ข้อความ<textarea rows={4} value={text} maxLength={8000} onChange={e=>setText(e.target.value)} placeholder="พิมพ์ความต้องการของคุณ"/></label>
  <button className="customer-primary" disabled={!logged||busy||!text.trim()} onClick={()=>void send()}>ส่งข้อความ</button>
  {logged&&<button className="customer-secondary" onClick={async()=>{await fetch(path,{method:"DELETE"});setMessages([]);setLogged(false);setText("");try{sessionStorage.removeItem(draftKey);}catch{}}}>ออกจากระบบ</button>}
  {chatUrl&&<a className="customer-secondary" href={chatUrl}>ติดต่อร้านผ่าน LINE</a>}</footer>
 </aside>;
}
