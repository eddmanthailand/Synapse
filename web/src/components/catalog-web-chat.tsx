"use client";
import {useEffect,useLayoutEffect,useState,useRef} from "react";
import {acceptedFileTypes,maxFileSize,maxTotalSize,maxFiles,type Attachment} from "@/lib/web-chat/attachments";
import {senderLabel} from "@/lib/web-chat/sender";
type Message={id:string;author:string;body:string;created_at:string;sender_display_name?:string|null};
const path="/api/catalog/web-chat";
const draftKey="synapse-web-chat-quote";
export function CatalogWebChat({name,onClose,quote,chatUrl}:{name:string;onClose:()=>void;quote:string;chatUrl:string|null}){
 const [messages,setMessages]=useState<Message[]>([]),[text,setText]=useState(quote),[status,setStatus]=useState("กำลังโหลด…"),[logged,setLogged]=useState(false),[waiting,setWaiting]=useState(false),[busy,setBusy]=useState(false);
 const [loginFeedback,setLoginFeedback]=useState("");
 const [auth,setAuth]=useState<"loading"|"guest"|"ready"|"error">("loading"),[showLogin,setShowLogin]=useState(false),[showMenu,setShowMenu]=useState(false);
 const [attachments,setAttachments]=useState<Attachment[]>([]),[attachmentsReady,setAttachmentsReady]=useState(false),[files,setFiles]=useState<File[]>([]);const sending=useRef(false);const inputRef=useRef<HTMLInputElement>(null),pending=useRef<{id:string;body:string;files:File[]}|null>(null);
 const bodyRef=useRef<HTMLDivElement>(null),followLatest=useRef(true);
 const lastMessageId=messages.at(-1)?.id;
 useLayoutEffect(()=>{
  const body=bodyRef.current;
  if(logged&&body&&followLatest.current)body.scrollTop=body.scrollHeight;
 },[logged,lastMessageId,messages.length,attachments.length,waiting,status,busy,files.length,text]);
 useEffect(()=>{
  const body=bodyRef.current;if(!body)return;
  const resize=new ResizeObserver(()=>{if(followLatest.current)body.scrollTop=body.scrollHeight;});
  resize.observe(body);return()=>resize.disconnect();
 },[]);
 function addFiles(next:File[]){
  const merged=[...files,...next];
  if(merged.length>maxFiles||merged.some(f=>!acceptedFileTypes.some(t=>t===f.type)||f.size<=0||f.size>maxFileSize)||merged.reduce((n,f)=>n+f.size,0)>maxTotalSize){setStatus("แนบ PDF, PNG, JPEG ได้ไม่เกิน 3 ไฟล์ ไฟล์ละ 4 MB รวม 6 MB");return;}
  setFiles(merged);pending.current=null;setStatus("");
 }
 async function refresh(){
  try{
   const res=await fetch(path,{cache:"no-store"});if(res.status===401){followLatest.current=true;setMessages([]);setAttachments([]);setFiles([]);pending.current=null;setLogged(false);setAuth("guest");setStatus("");return;}
   if(!res.ok)throw Error("unavailable");
   const data=await res.json();setMessages(data.messages);setAttachments(data.attachments??[]);setAttachmentsReady(data.attachmentsReady===true);setWaiting(data.waiting);setLogged(true);setAuth("ready");setShowLogin(false);setLoginFeedback("");setStatus("");
  }catch{followLatest.current=true;setLogged(false);setAuth("error");setMessages([]);setAttachments([]);setWaiting(false);setStatus("แชทไม่พร้อมใช้งานในขณะนี้");}
 }
 useEffect(()=>{const initial=setTimeout(()=>{try{const pending=sessionStorage.getItem(draftKey);if(pending)setText(pending);const url=new URL(window.location.href);const feedback=url.searchParams.get("login");if(feedback==="cancelled"||feedback==="failed"){setLoginFeedback(feedback==="cancelled"?"ยังไม่ได้เข้าสู่ระบบ คุณสามารถลองใหม่ได้":"เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง");url.searchParams.delete("login");window.history.replaceState(null,"",url.toString());}}catch{}void refresh();},0);const timer=setInterval(()=>void refresh(),5000);return()=>{clearTimeout(initial);clearInterval(timer);};},[]);
 useEffect(()=>{const update=setTimeout(()=>{if(quote){setText(quote);try{sessionStorage.setItem(draftKey,quote);}catch{}}},0);return()=>clearTimeout(update);},[quote]);
 async function send(){
  if((!text.trim()&&!files.length)||sending.current||!logged)return;
  sending.current=true;followLatest.current=true;setBusy(true);setStatus("กำลังส่ง…");
  try{
   if(!pending.current||pending.current.body!==text||pending.current.files!==files)pending.current={id:crypto.randomUUID(),body:text,files};
   const id=pending.current.id;
   let res;
   if(files.length){const form=new FormData();form.set("id",id);form.set("body",text);files.forEach(f=>form.append("files",f));res=await fetch(path+"/files",{method:"POST",body:form});}
   else res=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,body:text})});
   if(!res.ok){const failure=await res.json().catch(()=>null);setStatus(res.status===429?"ส่งข้อความบ่อยเกินไป กรุณารอสักครู่":typeof failure?.error==="string"&&/[ก-๙]/.test(failure.error)?failure.error:"ยังส่งข้อความไม่สำเร็จ");return;}
   setText("");setFiles([]);pending.current=null;try{sessionStorage.removeItem(draftKey);}catch{}await refresh();
  }catch{setStatus("ยังไม่ยืนยันว่าข้อความส่งสำเร็จ โปรดตรวจประวัติก่อนลองใหม่");}finally{sending.current=false;setBusy(false);}
 }
 const saveDraft=()=>{try{if(text)sessionStorage.setItem(draftKey,text);else sessionStorage.removeItem(draftKey);}catch{}};
 async function logout(){const res=await fetch(path,{method:"DELETE"}).catch(()=>null);if(!res?.ok){setStatus("ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง");return;}followLatest.current=true;setMessages([]);setAttachments([]);setFiles([]);pending.current=null;setLogged(false);setAuth("guest");setShowMenu(false);setText("");try{sessionStorage.removeItem(draftKey);}catch{}}
 return <aside className="customer-chat-panel customer-chat-compact" role="dialog" aria-label="คุยกับ AI Admin" onKeyDown={e=>{if(e.key==="Escape"){if(showMenu)setShowMenu(false);else if(showLogin)setShowLogin(false);else onClose();}}}>
  <header><div><strong>✦ AI Admin</strong><small>{name} · แชทกับร้าน</small></div><div className="customer-chat-header-actions">
   {logged&&<div className="customer-chat-menu-wrap"><button type="button" className="customer-chat-header-button" aria-label="เมนูแชท" aria-expanded={showMenu} onClick={()=>setShowMenu(!showMenu)}>⋯</button>{showMenu&&<div className="customer-chat-menu"><button type="button" onClick={()=>void logout()}>ออกจากระบบ</button></div>}</div>}
   <button type="button" className="customer-chat-header-button" aria-label="ปิด" onClick={onClose}>×</button></div></header>
  <div ref={bodyRef} className="customer-chat-body" aria-live="polite" onScroll={e=>{if(logged){const el=e.currentTarget;followLatest.current=el.scrollHeight-el.scrollTop-el.clientHeight<=72;}}}>
   <p className="customer-chat-message customer-chat-message-incoming customer-chat-welcome">สวัสดีค่ะ เลือกสินค้าหรือสอบถามรายละเอียดได้เลยนะคะ</p>
   {logged&&messages.map(m=><div key={m.id} className={"customer-chat-message "+(m.author==="customer"?"customer-chat-message-outgoing":m.author==="system"?"customer-chat-message-system":"customer-chat-message-incoming")}><small>{senderLabel(m.author,m.sender_display_name)}</small><p>{m.body}</p>{attachments.filter(a=>a.message_id===m.id).map(a=><p key={a.id}><a href={path+"/files?id="+encodeURIComponent(a.id)}>{a.name} ↓</a></p>)}</div>)}
   {logged&&waiting&&<p>เจ้าของร้านกำลังตรวจสอบรายละเอียด คุณสามารถฝากข้อความเพิ่มเติมได้ค่ะ</p>}
   {status&&<p role="status">{status}</p>}
   {!logged&&auth==="guest"&&<div className="customer-chat-auth">
    {text&&<label className="customer-field customer-chat-draft">ร่างข้อความก่อนส่ง<textarea aria-label="ข้อความ" rows={3} value={text} maxLength={8000} onChange={e=>setText(e.target.value)}/></label>}
    <strong>เริ่มต้นสนทนา</strong>{loginFeedback&&<p role="status">{loginFeedback}</p>}<p>เข้าสู่ระบบเพื่อเก็บประวัติแชทของคุณ</p>
    {!showLogin?<button type="button" className="customer-primary" onClick={()=>{setLoginFeedback("");setShowLogin(true);}}>เข้าสู่ระบบ</button>:<div className="customer-chat-login-options"><p>เลือกวิธีเข้าสู่ระบบ</p><a className="customer-primary" href={path+"/login"} onClick={saveDraft}>เข้าสู่ระบบด้วย LINE</a><button className="customer-secondary" type="button" onClick={()=>setShowLogin(false)}>ย้อนกลับ</button></div>}
   </div>}
   {!logged&&auth==="error"&&<div className="customer-chat-auth"><button className="customer-primary" onClick={()=>void refresh()}>ลองอีกครั้ง</button>{chatUrl&&<a className="customer-secondary" href={chatUrl} onClick={saveDraft}>ติดต่อร้านผ่าน LINE</a>}</div>}
  </div>
  {logged&&<footer className="customer-chat-composer" onDragOver={e=>{if(attachmentsReady)e.preventDefault();}} onDrop={e=>{if(attachmentsReady){e.preventDefault();if(!busy)addFiles(Array.from(e.dataTransfer.files));}}}>
   {files.length>0&&<div className="customer-chat-files">{files.map((f,i)=><span key={i}>{f.name}<button type="button" disabled={busy} aria-label={"ลบ "+f.name} onClick={()=>{setFiles(files.filter((_,j)=>j!==i));pending.current=null;}}>×</button></span>)}</div>}
   <div className="customer-chat-compose-row">
    {attachmentsReady&&<><input ref={inputRef} type="file" accept={acceptedFileTypes.join(",")} multiple hidden onChange={e=>{addFiles(Array.from(e.target.files??[]));e.target.value="";}}/><button type="button" className="customer-secondary customer-chat-icon" disabled={busy} aria-label="แนบไฟล์" title="แนบ PDF, PNG, JPEG" onClick={()=>inputRef.current?.click()}>+</button></>}
    <textarea aria-label="ข้อความ" rows={1} value={text} maxLength={8000} onChange={e=>{setText(e.target.value);}} placeholder="พิมพ์ข้อความ" onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.keyCode!==229&&!e.repeat){e.preventDefault();void send();}}}/>
    <button className="customer-primary customer-chat-icon" type="button" aria-label="ส่งข้อความ" title="ส่งข้อความ" disabled={busy||(!text.trim()&&!files.length)} onClick={()=>void send()}>↑</button>
   </div>
  </footer>}
 </aside>;
}
