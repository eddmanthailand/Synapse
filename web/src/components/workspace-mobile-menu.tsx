"use client";
import {useEffect,useRef,useState} from "react";

export function useMobileWorkspaceMenu(){
 const [open,setOpen]=useState(false),button=useRef<HTMLButtonElement>(null);
 function close(restore=false){setOpen(false);if(restore)button.current?.focus();}
 useEffect(()=>{
  if(!open)return;
  const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){setOpen(false);button.current?.focus();}};
  const desktop=window.matchMedia("(min-width: 901px)");const resize=()=>{if(desktop.matches)setOpen(false);};
  document.addEventListener("keydown",key);desktop.addEventListener("change",resize);
  return()=>{document.removeEventListener("keydown",key);desktop.removeEventListener("change",resize);};
 },[open]);
 return {open,button,close,toggle:()=>setOpen(v=>!v)};
}
export function MobileWorkspaceMenuButton({menu,controls,label}:{menu:ReturnType<typeof useMobileWorkspaceMenu>;controls:string;label:string}){
 return <button ref={menu.button} type="button" className="owner-mobile-nav-trigger" aria-label={label} title={label} aria-expanded={menu.open} aria-controls={controls} onClick={menu.toggle}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>;
}
export function MobileWorkspaceBackdrop({menu}:{menu:ReturnType<typeof useMobileWorkspaceMenu>}){
 return menu.open?<button type="button" className="owner-mobile-nav-backdrop" aria-label="ปิดเมนู" onClick={()=>menu.close(true)}/>:null;
}
