"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {chatAlertHref,chatAlertPollMs,newChatAlerts,playChatChime,type ChatAlert} from "@/lib/owner-chat-alerts";

type Snapshot={owner:string;alerts:ChatAlert[];channels:{line:boolean;web:boolean}};
const soundKey="synapse-chat-chime-enabled";
export default function OwnerChatAlerts(){
 const [open,setOpen]=useState(false),[alerts,setAlerts]=useState<ChatAlert[]>([]),[unread,setUnread]=useState(0),[sound,setSound]=useState(true),[unlocked,setUnlocked]=useState(false),[status,setStatus]=useState(""),[toast,setToast]=useState<ChatAlert|null>(null);
 const ctx=useRef<AudioContext|null>(null),lastPlayed=useRef(0),seen=useRef<Set<string>|null>(null),scope=useRef(""),soundRef=useRef(true),busy=useRef(false),panel=useRef<HTMLDivElement>(null);
 const unlock=useCallback(async()=>{
  try { const Ctx=window.AudioContext||(window as typeof window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!Ctx)return false;
   ctx.current??=new Ctx();if(ctx.current.state==="suspended")await ctx.current.resume();const ready=ctx.current.state==="running";setUnlocked(ready);return ready;
  } catch {return false;}
 },[]);
 useEffect(()=>{
  try{soundRef.current=localStorage.getItem(soundKey)!=="0";setSound(soundRef.current);if(new URLSearchParams(location.search).get("alerts")==="1")setOpen(true);}catch{}
  const gesture=()=>{if(soundRef.current)void unlock();};
  window.addEventListener("pointerdown",gesture,{once:true});window.addEventListener("keydown",gesture,{once:true});
  return()=>{window.removeEventListener("pointerdown",gesture);window.removeEventListener("keydown",gesture);void ctx.current?.close().catch(()=>{});ctx.current=null;};
 },[unlock]);
 useEffect(()=>{
  let active=true;
  async function poll(){
   if(busy.current||document.visibilityState!=="visible")return;
   busy.current=true;
   try{
    const res=await fetch("/api/admin/owner-chat-alerts",{cache:"no-store"});
    if(!res.ok)throw Error();
    const data=await res.json() as Snapshot;if(!active)return;
    const key="synapse-chat-seen-"+data.owner;
    if(scope.current!==key){scope.current=key;seen.current=null;setUnread(0);}
    let stored:string[]|null=null;
    try{const raw=localStorage.getItem(key);if(raw)stored=JSON.parse(raw) as string[];}catch{}
    const known=new Set([...(seen.current??[]),...(Array.isArray(stored)?stored:[])]);
    // First open establishes the baseline: never beep for historical messages.
    const incoming=seen.current||stored?newChatAlerts(data.alerts,known):[];
    for(const item of data.alerts)known.add(item.id);
    seen.current=known;
    try{localStorage.setItem(key,JSON.stringify([...known].slice(-500)));}catch{}
    setAlerts(data.alerts.slice(0,30));
    setStatus(!data.channels.line&&!data.channels.web?"ยังไม่ได้เชื่อมช่องทางแชต":"");
    if(incoming.length){
     setUnread(n=>n+incoming.length);setToast(incoming[0]);
     if(soundRef.current&&ctx.current&&Date.now()-lastPlayed.current>1000&&playChatChime(ctx.current))lastPlayed.current=Date.now();
    }
   }catch{if(active)setStatus("ตรวจข้อความใหม่ไม่ได้ชั่วคราว");}
   finally{busy.current=false;}
  }
  void poll();const timer=window.setInterval(()=>void poll(),chatAlertPollMs);
  const visible=()=>void poll();document.addEventListener("visibilitychange",visible);
  return()=>{active=false;clearInterval(timer);document.removeEventListener("visibilitychange",visible);};
 },[]);
 useEffect(()=>{if(!toast)return;const timer=window.setTimeout(()=>setToast(null),8000);return()=>clearTimeout(timer);},[toast]);
 useEffect(()=>{
  if(!open)return;const keys=(e:KeyboardEvent)=>{if(e.key==="Escape")setOpen(false);};
  const outside=(e:PointerEvent)=>{if(panel.current&&!panel.current.contains(e.target as Node))setOpen(false);};
  document.addEventListener("keydown",keys);document.addEventListener("pointerdown",outside);
  return()=>{document.removeEventListener("keydown",keys);document.removeEventListener("pointerdown",outside);};
 },[open]);
 async function setSoundPreference(next:boolean){
  const changed=next!==soundRef.current;soundRef.current=next;setSound(next);
  try{localStorage.setItem(soundKey,next?"1":"0");}catch{}
  if(next&&changed){if(await unlock()&&ctx.current)playChatChime(ctx.current);}
 }
 useEffect(()=>{const command=(e:Event)=>{const {enabled,accept}=(e as CustomEvent<{enabled:boolean;accept:(v:boolean)=>void}>).detail;void setSoundPreference(enabled).then(()=>accept(soundRef.current));};window.addEventListener("synapse-chat-sound",command);return()=>window.removeEventListener("synapse-chat-sound",command);},[unlock]);
 return <div className="owner-chat-alerts" ref={panel}>
  <button type="button" className="owner-chat-alert-button" aria-label={unread?"ข้อความลูกค้าใหม่ "+unread+" รายการ":"แจ้งเตือนลูกค้า"} aria-expanded={open} title="แจ้งเตือนลูกค้า" onClick={()=>{setOpen(v=>!v);setUnread(0);if(soundRef.current)void unlock();}}>
    <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M18 8a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 20h4"/></svg>{unread>0&&<span>{Math.min(unread,99)}</span>}
  </button>
  {toast&&!open&&<aside className="owner-chat-alert-toast" role="status"><Link href={chatAlertHref(toast)??"#"} onClick={()=>{setToast(null);setUnread(0);}}><strong>ข้อความใหม่จาก {toast.customerName}</strong><small>{toast.channel==="web"?"Web Chat":"LINE OA"} · เปิดบทสนทนา ↗</small></Link><button type="button" onClick={()=>setToast(null)} aria-label="ปิดแจ้งเตือน">×</button></aside>}
  {open&&<section className="owner-chat-alert-panel" aria-label="แจ้งเตือนข้อความลูกค้า">
    <header><strong>ข้อความลูกค้า</strong><button type="button" aria-pressed={sound} onClick={()=>void setSoundPreference(!soundRef.current)}>{sound?"เสียงเปิด":"เสียงปิด"}</button></header>
    {sound&&!unlocked&&<p>แตะปุ่มแจ้งเตือนเพื่อเปิดเสียงบนอุปกรณ์นี้</p>}
    {status&&<p role="status">{status}</p>}
    {alerts.length===0?<p>ยังไม่มีข้อความใหม่</p>:<ul>{alerts.map(a=><li key={a.id}><Link href={chatAlertHref(a)??"#"} onClick={()=>{setOpen(false);setUnread(0);}}><strong>{a.customerName}</strong><small>{a.channel==="web"?"Web Chat":"LINE OA"} · {new Date(a.at).toLocaleTimeString("th-TH",{hour:"2-digit",minute:"2-digit"})}</small><span>เปิดบทสนทนา ↗</span></Link></li>)}</ul>}
  </section>}
 </div>;
}
