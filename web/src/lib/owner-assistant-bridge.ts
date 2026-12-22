"use client";
import {useEffect} from "react";
import {acceptedChanges,type AssistantContext,type AssistantChange} from "@/lib/owner-assistant-context";
const requestEvent="synapse-owner-assistant-context",applyEvent="synapse-owner-assistant-apply";
export function useOwnerAssistantBridge(context:AssistantContext|null,apply:(patch:Record<string,string>)=>void){
 useEffect(()=>{
  if(!context)return;
  const collect=(e:Event)=>(e as CustomEvent<{accept:(c:AssistantContext)=>void}>).detail.accept(context);
  const update=(e:Event)=>{const {target,changes,accept}=(e as CustomEvent<{target:AssistantContext;changes:AssistantChange[];accept:()=>void}>).detail;const patch=acceptedChanges(context,target,changes);if(patch){apply(patch);accept();}};
  window.addEventListener(requestEvent,collect);window.addEventListener(applyEvent,update);
  return ()=>{window.removeEventListener(requestEvent,collect);window.removeEventListener(applyEvent,update);};
 },[context,apply]);
}
export function collectOwnerAssistantContext(screen:"profile"|"catalog"|"showcase"):AssistantContext|null{
 const candidates:AssistantContext[]=[];
 window.dispatchEvent(new CustomEvent(requestEvent,{detail:{accept:(c:AssistantContext)=>candidates.push(c)}}));
 return candidates.filter(c=>screen==="profile"?c.kind==="profile":screen==="catalog"?c.kind!=="profile":false).sort((a,b)=>(b.priority??0)-(a.priority??0))[0]??null;
}
export function applyOwnerAssistantDraft(target:AssistantContext,changes:AssistantChange[]){
 let accepted=false;
 window.dispatchEvent(new CustomEvent(applyEvent,{detail:{target,changes,accept:()=>{accepted=true;}}}));return accepted;
}
