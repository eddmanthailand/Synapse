"use client";
import {useEffect,useRef,useState} from "react";
import {playbackText,visualSteps,type VisualPhase,type VisualPlan} from "@/lib/owner-visual-action";
const show=(value:unknown)=>value===undefined||value===null||value===""?"ยังไม่ได้บันทึก":typeof value==="string"?value:JSON.stringify(value);
export default function OwnerVisualAction({plan,phase,onNavigate,error}:{plan:VisualPlan;phase:VisualPhase;onNavigate?:(path:string)=>boolean;error?:string}){
 const [played,setPlayed]=useState(false),[replay,setReplay]=useState(0);const fieldsRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{setPlayed(true);},[]);
 useEffect(()=>{if(!played||phase!=="preview"||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;const parent=fieldsRef.current;if(!parent||plan.fields.length<2)return;let i=0;const timer=window.setInterval(()=>{i++;const item=parent.children.item(i) as HTMLElement|null;if(!item){window.clearInterval(timer);return;}parent.scrollTo({top:item.offsetTop-parent.offsetTop,behavior:"smooth"});},580);return()=>window.clearInterval(timer);},[played,phase,plan.fields.length]);
 useEffect(()=>{
  if(phase!=="preview"||!plan.fieldKeys?.length||!window.matchMedia("(min-width:1024px) and (orientation:landscape)").matches)return;
  // A clearly labelled overlay illustrates the actual validated before/after values.
  // It never writes to a controlled input, invokes its onChange, or commits anything.
  let cancelled=false;const cleanups=new Set<()=>void>(),reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait=(ms:number)=>new Promise<void>(resolve=>window.setTimeout(resolve,ms));
  const find=(key:string)=>Array.from(document.querySelectorAll<HTMLElement>("[data-owner-field]")).find(el=>el.dataset.ownerField===key&&el.getClientRects().length>0);
  const run=async()=>{
   // The first section is already opened by the proposal. Go to subsequent sections only
   // through the shared guarded navigation callback; skip if the owner has unsaved edits.
   for(const field of plan.fields){
    if(cancelled||!field.key)continue;
    let host=find(field.key);
    if(!host&&field.targetPath&&onNavigate){onNavigate(field.targetPath);for(let i=0;i<10&&!cancelled&&!host;i++){await wait(100);host=find(field.key);}}
    if(cancelled||!host)continue;
    // Page navigation may briefly reveal a disabled, initial empty field before server data loads.
    const textControl=(el:HTMLElement)=>el.querySelector<HTMLInputElement|HTMLTextAreaElement>("textarea,input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden])");
    for(let i=0;i<12&&!cancelled;i++){const c=textControl(host);if(!c||!c.disabled&&(!field.before||c.value===field.before))break;await wait(100);const current=find(field.key);if(current)host=current;}
    if(cancelled)break;
    const marked=host;marked.classList.add("owner-visual-highlight");marked.scrollIntoView({block:"center",behavior:reduced?"instant":"smooth"});
    const clearMark=()=>marked.classList.remove("owner-visual-highlight");cleanups.add(clearMark);
    const input=textControl(marked);
    if(input&&typeof field.before==="string"&&typeof field.after==="string"&&input.value===field.before){
     const overlay=document.createElement("div");overlay.className="owner-visual-text-preview";overlay.setAttribute("aria-hidden","true");overlay.dataset.preview="true";
     const body=document.createElement("div"),badge=document.createElement("small");body.className="owner-visual-text-preview-body";badge.textContent="ตัวอย่าง · ยังไม่บันทึก";overlay.append(body,badge);
     marked.classList.add("owner-visual-preview-host");marked.append(overlay);
     const place=()=>{const rect=input.getBoundingClientRect(),parent=marked.getBoundingClientRect(),style=getComputedStyle(input);Object.assign(overlay.style,{left:rect.left-parent.left+marked.scrollLeft+"px",top:rect.top-parent.top+marked.scrollTop+"px",width:rect.width+"px",height:rect.height+"px",fontFamily:style.fontFamily,fontSize:style.fontSize,lineHeight:style.lineHeight,padding:style.padding});};place();
     let removed=false;const remove=()=>{if(removed)return;removed=true;overlay.remove();marked.classList.remove("owner-visual-preview-host");input.removeEventListener("input",remove);window.removeEventListener("resize",place);};cleanups.add(remove);input.addEventListener("input",remove,{once:true});window.addEventListener("resize",place);
     const start=performance.now(),duration=reduced?0:1050;
     while(!cancelled&&!removed){const progress=duration?Math.min(1,(performance.now()-start)/duration):1;body.textContent=playbackText(field.before,field.after,progress);body.scrollTop=body.scrollHeight;if(progress>=1)break;await wait(35);}
     if(!cancelled)await wait(reduced?450:1700);remove();
    }else if(!cancelled)await wait(reduced?200:550);
    clearMark();
   }
  };
  const kickoff=window.setTimeout(()=>void run(),180);
  return()=>{cancelled=true;window.clearTimeout(kickoff);cleanups.forEach(fn=>fn());};
 },[phase,plan.fieldKeys?.join("|"),replay]);
 return <section className="owner-visual-action" aria-label="ตัวอย่างขั้นตอนการทำงาน">
  <div className="owner-visual-top"><strong>ตัวอย่างการทำงาน</strong><span>จากคำสั่งจริง</span>{phase==="preview"&&!!plan.fieldKeys?.length&&<button type="button" className="owner-visual-replay" aria-label="เล่นตัวอย่างการทำงานอีกครั้ง" onClick={()=>setReplay(n=>n+1)}>↻ เล่นซ้ำ</button>}</div>
  <div className="owner-visual-page"><span aria-hidden="true">▤</span><b>{plan.page}</b><a href={plan.path} onClick={e=>{if(onNavigate?.(plan.path))e.preventDefault()}}>เปิดหน้าจริง ↗</a></div>
  <div className={"owner-visual-fields"+(played?" is-playing":"")} ref={fieldsRef}>
   {plan.fields.map((field,i)=><div key={i} className="owner-visual-field" style={{animationDelay:Math.min(i*180,1000)+"ms"}}><small>{field.label}</small>{field.before!==undefined&&<del>{show(field.before)}</del>}<div className="owner-visual-input">{show(field.after)}</div></div>)}
  </div>
  <ol className="owner-visual-steps" aria-live="polite">{visualSteps(phase,plan.verb,plan.completionLabel).map(step=><li key={step.label} data-state={step.state}><span aria-hidden="true">{step.state==="done"?"✓":step.state==="failed"?"!":step.state==="active"?"◌":"○"}</span>{step.label}</li>)}</ol>
  {error&&<p role="alert" className="owner-visual-error">{error}</p>}
 </section>;
}
