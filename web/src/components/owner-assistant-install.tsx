"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
type InstallPrompt=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
export default function OwnerAssistantInstall(){
 const pending=useRef<InstallPrompt|null>(null);
 const [ready,setReady]=useState(false),[installed,setInstalled]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 useEffect(()=>{
  if(window.matchMedia("(display-mode: standalone)").matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone)){window.location.replace("/admin/owner-assistant-mobile");return;}
  const onPrompt=(e:Event)=>{e.preventDefault();pending.current=e as InstallPrompt;setReady(true);setStatus("");};
  const onInstalled=()=>{pending.current=null;setReady(false);setInstalled(true);setStatus("");};
  window.addEventListener("beforeinstallprompt",onPrompt);window.addEventListener("appinstalled",onInstalled);
  if("serviceWorker" in navigator)navigator.serviceWorker.register("/owner-assistant-sw.js",{scope:"/admin/owner-assistant-mobile"}).catch(()=>setStatus("ยังเปิดระบบติดตั้งไม่ได้ ลองโหลดหน้านี้ใหม่"));
  return()=>{window.removeEventListener("beforeinstallprompt",onPrompt);window.removeEventListener("appinstalled",onInstalled);};
 },[]);
 async function install(){
  const prompt=pending.current;if(!prompt)return;
  setBusy(true);setStatus("");
  try{await prompt.prompt();const choice=await prompt.userChoice;setInstalled(choice.outcome==="accepted");if(choice.outcome!=="accepted")setStatus("ยังไม่ได้ติดตั้ง");}
  catch{setStatus("ไม่สามารถเปิดการติดตั้งได้ กรุณาใช้เมนูติดตั้งของเบราว์เซอร์");}
  finally{pending.current=null;setReady(false);setBusy(false);}
 }
 return <main className="owner-assistant-install-page"><section>
  <img src="/assistant/icon-192.png" width={72} height={72} alt="" />
  <h1>ติดตั้งแอปพลิเคชัน</h1>
  {installed?<p role="status">ติดตั้งแล้ว</p>:<>
   <button type="button" disabled={!ready||busy} onClick={()=>void install()}>{busy?"กำลังเปิดการติดตั้ง":ready?"ติดตั้งแอปพลิเคชัน":"รอเบราว์เซอร์รองรับการติดตั้ง"}</button>
   {!ready&&!busy&&<p className="owner-install-hint">หากปุ่มยังไม่พร้อม หรือเคยติดตั้งแล้ว ให้ตรวจสอบเมนูติดตั้งแอปของเบราว์เซอร์ สำหรับ iPhone ให้เลือก แชร์ → เพิ่มไปที่หน้าจอโฮม</p>}
  </>}
  {status&&<p role="status">{status}</p>}
  <Link href="/admin/business-form-preview">กลับพื้นที่ทดสอบฟอร์มธุรกิจ</Link>
 </section></main>;
}
