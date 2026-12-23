"use client";
import {useEffect,useState,useRef} from "react";
import {acceptedFileTypes,maxFileSize,maxTotalSize,maxFiles,type Attachment} from "@/lib/web-chat/attachments";
import {senderLabel} from "@/lib/web-chat/sender";
type Message={id:string;author:string;body:string;created_at:string;sender_display_name?:string|null};
const path="/api/catalog/web-chat";
const draftKey="synapse-web-chat-quote";
export function CatalogWebChat({name,onClose,quote,chatUrl}:{name:string;onClose:()=>void;quote:string;chatUrl:string|null}){
 const [messages,setMessages]=useState<Message[]>([]),[text,setText]=useState(quote),[status,setStatus]=useState("กำลังโหลด…"),[logged,setLogged]=useState(false),[waiting,setWaiting]=useState(false),[busy,setBusy]=useState(false);
 const [attachments,setAttachments]=useState<Attachment[]>([]),[attachmentsReady,setAttachmentsReady]=useState(false),[files,setFiles]=useState<File[]>([]);const inputRef=useRef<HTMLInputElement>(null),pending=useRef<{id:string;body:string;files:File[]}|null>(null);
 function addFiles(next:File[]){
  const merged=[...files,...next];
  if(merged.length>maxFiles||merged.some(f=>!acceptedFileTypes.some(t=>t===f.type)||f.size<=0||f.size>maxFileSize)||merged.reduce((n,f)=>n+f.size,0)>maxTotalSize){setStatus("แนบ PDF, PNG, JPEG ได้ไม่เกิน 3 ไฟล์ ไฟล์ละ 4 MB รวม 6 MB");return;}
  setFiles(merged);pending.current=null;setStatus("");
 }
 async function refresh(){
  try{
   const res=await fetch(path,{cache:"no-store"});if(res.status===401){setMessages([]);setAttachments([]);setFiles([]);pending.current=null;setLogged(false);setStatus("เข้าสู่ระบบด้วย LINE เพื่อเก็บประวัติแชทของคุณ");return;}
   if(!res.ok)throw Error("unavailable");
   const data=await res.json();setMessages(data.messages);setAttachments(data.attachments??[]);setAttachmentsReady(data.attachmentsReady===true);setWaiting(data.waiting);setLogged(true);setStatus("");
  }catch{setLogged(false);setStatus("แชทไม่พร้อมใช้งานในขณะนี้ กรุณาลองใหม่หรือติดต่อร้านทาง LINE");}
 }
 useEffect(()=>{const initial=setTimeout(()=>{try{const pending=sessionStorage.getItem(draftKey);if(pending)setText(pending);}catch{}void refresh();},0);const timer=setInterval(()=>void refresh(),5000);return()=>{clearTimeout(initial);clearInterval(timer);};},[]);
 useEffect(()=>{const update=setTimeout(()=>{if(quote){setText(quote);try{sessionStorage.setItem(draftKey,quote);}catch{}}},0);return()=>clearTimeout(update);},[quote]);
 async function send(){
  if((!text.trim()&&!files.length)||busy||!logged)return;
  setBusy(true);setStatus("กำลังส่ง…");
  try{
   if(!pending.current||pending.current.body!==text||pending.current.files!==files)pending.current={id:crypto.randomUUID(),body:text,files};
   const id=pending.current.id;
   let res;
   if(files.length){const form=new FormData();form.set("id",id);form.set("body",text);files.forEach(f=>form.append("files",f));res=await fetch(path+"/files",{method:"POST",body:form});}
   else res=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,body:text})});
   if(!res.ok){const failure=await res.json().catch(()=>null);setStatus(res.status===429?"ส่งข้อความบ่อยเกินไป กรุณารอสักครู่":typeof failure?.error==="string"&&/[ก-๙]/.test(failure.error)?failure.error:"ยังส่งข้อความไม่สำเร็จ");return;}
   setText("");setFiles([]);pending.current=null;try{sessionStorage.removeItem(draftKey);}catch{}await refresh();
  }catch{setStatus("ยังไม่ยืนยันว่าข้อความส่งสำเร็จ โปรดตรวจประวัติก่อนลองใหม่");}finally{setBusy(false);}
 }
 return <aside className="customer-chat-panel" role="dialog" aria-label="คุยกับ AI Admin">
  <header><div><strong>✦ AI Admin</strong><small>{name} · แชทกับร้าน</small></div><button className="customer-secondary" onClick={onClose}>ปิด</button></header>
  <div className="customer-chat-body" aria-live="polite">
   <p className="customer-note">สวัสดีค่ะ เลือกสินค้าหรือสอบถามรายละเอียดได้เลยนะคะ</p>
   {messages.map(m=><div key={m.id} className="customer-note" style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",textAlign:m.author==="customer"?"right":"left"}}><small>{senderLabel(m.author,m.sender_display_name)}</small><p>{m.body}</p>{attachments.filter(a=>a.message_id===m.id).map(a=><p key={a.id}><a href={path+"/files?id="+encodeURIComponent(a.id)}>{a.name} ↓</a></p>)}</div>)}
   {waiting&&<p>เจ้าของร้านกำลังตรวจสอบรายละเอียด คุณสามารถฝากข้อความเพิ่มเติมได้ค่ะ</p>}
   {status&&<p role="status">{status}</p>}
   {!logged&&<a className="customer-primary" href={path+"/login"} onClick={()=>{try{if(text)sessionStorage.setItem(draftKey,text);}catch{}}}>เข้าสู่ระบบด้วย LINE</a>}
  </div>
  <footer><label className="customer-field">ข้อความ<textarea rows={4} value={text} maxLength={8000} onChange={e=>setText(e.target.value)} placeholder="พิมพ์ความต้องการของคุณ"/></label>
  {logged&&attachmentsReady&&<div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)addFiles(Array.from(e.dataTransfer.files));}} style={{border:"1px dashed currentColor",borderRadius:8,padding:8}}>
   <input ref={inputRef} type="file" accept={acceptedFileTypes.join(",")} multiple hidden onChange={e=>{addFiles(Array.from(e.target.files??[]));e.target.value="";}}/>
   <button type="button" className="customer-secondary" disabled={busy} onClick={()=>inputRef.current?.click()}>เลือกไฟล์ / ลากไฟล์มาวางที่นี่</button><small> PDF, PNG, JPEG · เจ้าของร้านตรวจไฟล์อ้างอิง</small>
   {files.map((f,i)=><p key={i}>{f.name} <button disabled={busy} onClick={()=>{setFiles(files.filter((_,j)=>j!==i));pending.current=null;}}>ลบ</button></p>)}
  </div>}
  <button className="customer-primary" disabled={!logged||busy||(!text.trim()&&!files.length)} onClick={()=>void send()}>ส่งข้อความ</button>
  {logged&&<button className="customer-secondary" onClick={async()=>{await fetch(path,{method:"DELETE"});setMessages([]);setAttachments([]);setFiles([]);pending.current=null;setLogged(false);setText("");try{sessionStorage.removeItem(draftKey);}catch{}}}>ออกจากระบบ</button>}
  {chatUrl&&<a className="customer-secondary" href={chatUrl}>ติดต่อร้านผ่าน LINE</a>}</footer>
 </aside>;
}
