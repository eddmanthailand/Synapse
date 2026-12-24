"use client";
import {useEffect,useState,useRef} from "react";
import {canStartOwnerVoice,ownerVoiceStatus,voiceDuration,type VoiceState} from "@/lib/owner-voice-pilot";
export function OwnerVoiceIcon(){
 return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4"/></svg>;
}
export default function OwnerVoicePanel({onClose}:{onClose:()=>void}){
 const [phase,setPhase]=useState<VoiceState>("idle"),[reason,setReason]=useState(""),[elapsed,setElapsed]=useState(0);
 const abort=useRef<AbortController|null>(null);
 const stop=()=>{abort.current?.abort();abort.current=null;setPhase("stopped");setElapsed(0);};
 useEffect(()=>()=>abort.current?.abort(),[]);
 async function start(){
  const controller=new AbortController();abort.current=controller;setElapsed(0);setPhase("connecting");setReason("");
  try{
   const r=await fetch("/api/admin/owner-voice",{cache:"no-store",signal:controller.signal}),data=await r.json();
   if(controller.signal.aborted)return;
   if(!r.ok)throw Error(data.error||"ตรวจสอบสิทธิ์ไม่สำเร็จ");
   if(!canStartOwnerVoice(data)){setReason(data.reason||"ยังไม่พร้อมเปิดคุยสด");setPhase("blocked");return;}
   // The paid transport intentionally remains unimplemented until the backend
   // can guarantee reservation, provider-side cutoff, and usage reconciliation.
   setPhase("blocked");setReason("ยังไม่มีระบบควบคุมเซสชันจากเซิร์ฟเวอร์");
  }catch(e){if(!controller.signal.aborted){setPhase("error");setReason(e instanceof Error?e.message:"ตรวจสอบไม่สำเร็จ");}}
  finally{if(abort.current===controller)abort.current=null;}
 }
 return <section aria-label="คุยสด" style={{padding:"12px",border:"1px solid #cbded1",borderRadius:12,background:"#f5faf6",display:"grid",gap:8,minWidth:0}}>
  <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}><OwnerVoiceIcon/><strong style={{flex:1}}>คุยสด</strong><span style={{fontVariantNumeric:"tabular-nums"}} aria-label="ระยะเวลาสนทนา">{voiceDuration(elapsed)}</span><button type="button" onClick={()=>{stop();onClose();}} aria-label="ปิดคุยสด" style={{minHeight:40}}>×</button></div>
  <span role="status">{ownerVoiceStatus[phase]}</span>
  <small>GPT Realtime 2.1 Mini · OpenRouter · การสนทนาด้วยเสียงแยกจากการพูดเป็นข้อความ</small>
  {reason&&<small role="alert" style={{overflowWrap:"anywhere"}}>{reason}</small>}
  <small>ระบบจะต้องตรวจสอบเครดิตและเวลาสนทนาก่อนเปิดไมโครโฟน ปัจจุบันยังไม่มีการเชื่อมต่อกับโมเดล</small>
  <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" onClick={()=>void start()} disabled={phase==="connecting"} style={{minHeight:44,flex:"1 1 auto"}}>{phase==="connecting"?"กำลังตรวจสอบ…":"ตรวจสอบความพร้อม"}</button>
   <button type="button" onClick={stop} disabled={phase==="idle"||phase==="stopped"} aria-label="วางสาย" style={{minHeight:44,background:"#b42318",color:"#fff",border:0,borderRadius:9,padding:"8px 14px"}}>วางสาย</button></div>
 </section>;
}