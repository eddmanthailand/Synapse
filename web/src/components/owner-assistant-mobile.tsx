"use client";
import {useEffect,useRef,useState} from "react";
import {OwnerPreviewContent,ownerPreviewNavigation} from "@/components/owner-preview-workspace";
import {ownerCapabilities,ownerRouteForLabel,ownerScreenForPath,type OwnerScreen} from "@/lib/owner-capabilities";
import ConfirmActionProvider from "@/components/confirm-action";
import OwnerChatAlerts from "@/components/owner-chat-alerts";
import OwnerAssistantChat from "@/components/owner-assistant-chat";
import {SynapseMark} from "@/components/synapse-logo";
import type {AssistantMenuAction} from "@/components/assistant-action-menu";
type InstallPrompt=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
const api="/api/admin/owner-assistant-push";
function base64Key(key:string){const s=atob(key.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(key.length/4)*4,"="));return Uint8Array.from(s,c=>c.charCodeAt(0));}
export default function OwnerAssistantMobile(){
 const [installed,setInstalled]=useState(false),[canInstall,setCanInstall]=useState(false),[enabled,setEnabled]=useState(false),[config,setConfig]=useState<string|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const [menuOpen,setMenuOpen]=useState(false),[view,setView]=useState<OwnerScreen|null>(null),[detailKey,setDetailKey]=useState(0);
 const [jobAssistant,setJobAssistant]=useState(false); useEffect(()=>{const open=()=>setJobAssistant(true);window.addEventListener("owner-assistant-open-job",open);return()=>window.removeEventListener("owner-assistant-open-job",open)},[]);
 function openMenuPath(path:string){
  const selected=ownerScreenForPath(path,location.origin);if(!selected)return false;const url=new URL(path,location.origin);
  if(!window.dispatchEvent(new Event("owner-assistant-route-guard",{cancelable:true}))){window.dispatchEvent(new Event("owner-assistant-navigation-blocked"));setStatus("มีข้อมูลที่ยังไม่ได้บันทึก กรุณาตรวจร่างก่อนเปลี่ยนเมนู");return true;}
  window.history.replaceState(null,"",location.pathname+url.search+url.hash);setJobAssistant(false);setView(selected);setDetailKey(k=>k+1);setMenuOpen(false);return true;
 }
 function closeDetails(){if(!window.dispatchEvent(new Event("owner-assistant-route-guard",{cancelable:true}))){setStatus("มีข้อมูลที่ยังไม่ได้บันทึก กรุณาตรวจร่างก่อนกลับ");return;}window.history.replaceState(null,"",location.pathname);setJobAssistant(false);setView(null)}
 const worker=useRef<ServiceWorkerRegistration|null>(null),installPrompt=useRef<InstallPrompt|null>(null);
 useEffect(()=>{
  const check=()=>setInstalled(window.matchMedia("(display-mode: standalone)").matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone));
  check();
  const prompt=(e:Event)=>{e.preventDefault();installPrompt.current=e as InstallPrompt;setCanInstall(true);};
  const done=()=>{setInstalled(true);setCanInstall(false);};window.addEventListener("beforeinstallprompt",prompt);window.addEventListener("appinstalled",done);
  let live=true;
  if("serviceWorker" in navigator)navigator.serviceWorker.register("/owner-assistant-sw.js",{scope:"/admin/owner-assistant-mobile"}).then(async reg=>{if(!live)return;worker.current=reg;const sub=await reg.pushManager?.getSubscription();if(sub){const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"status",endpoint:sub.endpoint})});if(r.ok&&live)setEnabled(!!(await r.json()).enabled);}}).catch(()=>{if(live)setStatus("ยังเริ่มระบบแจ้งเตือนไม่สำเร็จ");});
  fetch(api,{cache:"no-store"}).then(async r=>{if(r.ok&&live)setConfig((await r.json()).publicKey);}).catch(()=>{});
  return()=>{live=false;window.removeEventListener("beforeinstallprompt",prompt);window.removeEventListener("appinstalled",done);};
 },[]);
 async function install(){const p=installPrompt.current;if(!p){setStatus("เปิดเมนูเบราว์เซอร์ แล้วเลือกติดตั้งแอปหรือเพิ่มไปยังหน้าจอโฮม");return;}await p.prompt();const choice=await p.userChoice;if(choice.outcome==="accepted")setInstalled(true);setCanInstall(false);installPrompt.current=null;}
 async function notifications(action:"enable"|"disable"|"test"){
  const reg=worker.current;if(!reg?.pushManager||!("Notification" in window)){setStatus("เบราว์เซอร์นี้ยังไม่รองรับแจ้งเตือน หรือบน iPhone ต้องเพิ่มไอคอนหน้าจอโฮมก่อน");return;}
  if(action!=="disable"&&!config){setStatus("ยังไม่ได้ตั้งค่ากุญแจ Web Push บนเซิร์ฟเวอร์");return;}
  setBusy(true);setStatus("");
  try{
   if(action==="enable"&&Notification.permission!=="granted"&&await Notification.requestPermission()!=="granted")throw Error("ยังไม่ได้อนุญาตให้ส่งการแจ้งเตือน");
   let sub=await reg.pushManager.getSubscription();
   if(action==="enable"){
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:base64Key(config!)});
   }
   if(!sub)throw Error("อุปกรณ์นี้ยังไม่ได้เปิดแจ้งเตือน");
   const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(action==="disable"?{action,endpoint:sub.endpoint}:{action,subscription:sub.toJSON()})});
   const result=await r.json();if(!r.ok)throw Error(result.error??"ไม่สำเร็จ");
   if(action==="disable"){await sub.unsubscribe();setEnabled(false);setStatus("ปิดการแจ้งเตือนแล้ว");}
   else if(action==="enable"){setEnabled(true);setStatus("เปิดการแจ้งเตือนแล้ว");}
   else setStatus("ระบบรับคำขอส่งแจ้งเตือนแล้ว กรุณาดูที่มือถือ");
  }catch(e){setStatus(e instanceof Error?e.message:"ยังเปิดแจ้งเตือนไม่สำเร็จ");}finally{setBusy(false);}
 }
 const actions:AssistantMenuAction[]=[
  ...(!installed?[{id:"install",label:canInstall?"ติดตั้งแอปพลิเคชัน":"เพิ่มไปหน้าจอมือถือ",icon:"install" as const,onSelect:()=>void install()}]:[]),
  {id:"notify",label:enabled?"ปิดแจ้งเตือน":"เปิดแจ้งเตือน",icon:"bell",disabled:busy,onSelect:()=>void notifications(enabled?"disable":"enable")},
  ...(enabled?[{id:"test",label:"ทดสอบการแจ้งเตือน",icon:"check" as const,disabled:busy,onSelect:()=>void notifications("test")}]:[]),
 ];
 return <ConfirmActionProvider><main onClickCapture={e=>{const target=(e.target as HTMLElement).closest("a[href]");if(!(target instanceof HTMLAnchorElement)||target.target==="_blank"||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.defaultPrevented)return;if(target.pathname===location.pathname&&target.hash)return;if(openMenuPath(target.href)){e.preventDefault();e.stopPropagation()}}} className={"owner-pwa-shell"+(view?" has-detail":"")+(menuOpen?" menu-open":"")}>
  <aside className="owner-pwa-menu" aria-label="เมนูแอปพลิเคชัน">
   <header><SynapseMark className="owner-mobile-mark"/><strong>Synapse</strong><button className="owner-pwa-menu-close" type="button" onClick={()=>setMenuOpen(false)} aria-label="ปิดเมนู">×</button></header>
   <button type="button" onClick={()=>{closeDetails();setMenuOpen(false)}} aria-current={!view?"page":undefined}>AI ผู้ช่วย</button>
   {ownerPreviewNavigation.map(({label,path})=>{const href=ownerRouteForLabel(label);return <button key={label} type="button" disabled={!href} aria-current={view&&ownerCapabilities[view].label===label?"page":undefined} onClick={()=>href&&openMenuPath(href)}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={path}/></svg>{label}</button>})}
  </aside>
  {menuOpen&&<button className="owner-pwa-backdrop" type="button" aria-label="ปิดเมนู" onClick={()=>setMenuOpen(false)}/>}
  <div className={"owner-mobile-assistant owner-pwa-chat"+(jobAssistant?" owner-pwa-job-assistant":"")}>
   <OwnerAssistantChat screen={view==="profile"||view==="catalog"||view==="showcase"?view:"mobile"} onNavigate={openMenuPath} managementScope={{target:view??"mobile",title:view?ownerCapabilities[view].label:"บริหารร้าน"}} utilityActions={actions} toolbarStatus={status?<div role="status" className="owner-chat-settings-status">{status}<button type="button" aria-label="ปิดข้อความแจ้งสถานะ" onClick={()=>setStatus("")}>×</button></div>:undefined} toolbarStart={<header className="owner-mobile-head"><button type="button" className="owner-pwa-menu-button" aria-label="เปิดเมนู" aria-expanded={menuOpen} onClick={()=>setMenuOpen(x=>!x)}>☰</button><SynapseMark className="owner-mobile-mark"/><span>AI ผู้ช่วย</span>{jobAssistant&&<button type="button" className="owner-pwa-menu-button" onClick={()=>setJobAssistant(false)}>กลับพรีวิวงาน</button>}<OwnerChatAlerts/></header>}/>
  </div>
  {view&&<section className="owner-pwa-detail" aria-label={ownerCapabilities[view].label}>
    <header><b>{ownerCapabilities[view].label}</b><button type="button" onClick={closeDetails}>กลับ AI ผู้ช่วย ×</button></header>
    <div className="owner-pwa-page" key={detailKey}><OwnerPreviewContent screen={view}/></div>
  </section>}
 </main></ConfirmActionProvider>;
}
