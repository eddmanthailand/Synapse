"use client";
import {useEffect,useId,useRef,useState} from "react";

export type AssistantIconName="plus"|"more"|"mic"|"stop"|"send"|"clip"|"image"|"customer"|"new"|"history"|"install"|"bell"|"check"|"spark"|"external";
const paths:Record<AssistantIconName,string>={
 plus:"M12 5v14M5 12h14",more:"M5 12h.01M12 12h.01M19 12h.01",
 mic:"M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm-6-3a6 6 0 0 0 12 0M12 18v3M9 21h6",
 stop:"M8 8h8v8H8z",send:"M12 19V5m-6 6 6-6 6 6",
 clip:"m8 13 6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l9-9",
 image:"M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M16 8h.01",
 customer:"M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21v-2a8 8 0 0 1 16 0v2",
 new:"M4 20h16M14 4l6 6M5 19l4-1L20 7l-4-4L5 14z",
 history:"M3 12a9 9 0 1 0 3-7M3 3v6h6M12 7v5l3 2",
 install:"M7 3h10v18H7zM10 5h4M11 18h2",
 bell:"M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zM10 20h4",
 check:"m5 12 4 4 10-10",spark:"M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z",external:"M13 5h6v6M19 5 10 14M10 5H5v14h14v-5",
};
export function AssistantIcon({name}:{name:AssistantIconName}){
 return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth={name==="more"?3:1.8} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}
export type AssistantMenuAction={id:string;label:string;icon:AssistantIconName;disabled?:boolean;onSelect:()=>void;description?:string};
export default function AssistantActionMenu({label,icon,actions,placement="below",disabled=false}:{label:string;icon:"plus"|"more";actions:AssistantMenuAction[];placement?:"above"|"below";disabled?:boolean}){
 const [open,setOpen]=useState(false),container=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),id=useId();
 useEffect(()=>{
  if(!open)return;
  const close=(e:PointerEvent)=>{if(!container.current?.contains(e.target as Node))setOpen(false);};
  const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.preventDefault();setOpen(false);trigger.current?.focus();}};
  document.addEventListener("pointerdown",close);document.addEventListener("keydown",key);
  return()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",key);};
 },[open]);
 return <div className={"owner-action-menu "+placement} ref={container}>
  <button ref={trigger} type="button" className="owner-chat-icon owner-menu-trigger" aria-label={label} title={label} aria-expanded={open} aria-controls={id} disabled={disabled} onClick={()=>setOpen(v=>!v)}><AssistantIcon name={icon}/></button>
  {open&&!disabled&&<div className="owner-action-popover" id={id} role="group" aria-label={label}>
   {actions.map(a=><button type="button" key={a.id} disabled={a.disabled} onClick={()=>{setOpen(false);a.onSelect();}}><AssistantIcon name={a.icon}/><span>{a.label}{a.description&&<small>{a.description}</small>}</span></button>)}
  </div>}
 </div>;
}
