"use client";
import {useEffect,useRef,useState} from "react";
import {visualSteps,type VisualPhase,type VisualPlan} from "@/lib/owner-visual-action";
const show=(value:unknown)=>value===undefined||value===null||value===""?"ยังไม่ได้บันทึก":typeof value==="string"?value:JSON.stringify(value);
export default function OwnerVisualAction({plan,phase,onNavigate,error}:{plan:VisualPlan;phase:VisualPhase;onNavigate?:(path:string)=>boolean;error?:string}){
 const [played,setPlayed]=useState(false);const fieldsRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{setPlayed(true);},[]);
 useEffect(()=>{if(!played||phase!=="preview"||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;const parent=fieldsRef.current;if(!parent||plan.fields.length<2)return;let i=0;const timer=window.setInterval(()=>{i++;const item=parent.children.item(i) as HTMLElement|null;if(!item){window.clearInterval(timer);return;}parent.scrollTo({top:item.offsetTop-parent.offsetTop,behavior:"smooth"});},580);return()=>window.clearInterval(timer);},[played,phase,plan.fields.length]);
 useEffect(()=>{
  if(phase!=="preview"||!plan.fieldKeys?.length||!window.matchMedia("(min-width:1024px) and (orientation:landscape)").matches)return;
  // Only illuminate real, visible fields whose keys came from the validated patch. Never type or write an unconfirmed value.
  let tries=0;const marked:HTMLElement[]=[];const timer=window.setInterval(()=>{
   tries++;const nodes=Array.from(document.querySelectorAll<HTMLElement>("[data-owner-field]")).filter(el=>plan.fieldKeys?.includes(el.dataset.ownerField??"")&&el.getClientRects().length>0);
   if(nodes.length){window.clearInterval(timer);nodes.forEach(el=>{el.classList.add("owner-visual-highlight");marked.push(el)});nodes[0].scrollIntoView({block:"center",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});}
   else if(tries>=15)window.clearInterval(timer);
  },150);
  return()=>{window.clearInterval(timer);marked.forEach(el=>el.classList.remove("owner-visual-highlight"));};
 },[phase,plan.fieldKeys?.join("|")]);
 return <section className="owner-visual-action" aria-label="ตัวอย่างขั้นตอนการทำงาน">
  <div className="owner-visual-top"><strong>ตัวอย่างการทำงาน</strong><span>จากคำสั่งจริง</span></div>
  <div className="owner-visual-page"><span aria-hidden="true">▤</span><b>{plan.page}</b><a href={plan.path} onClick={e=>{if(onNavigate?.(plan.path))e.preventDefault()}}>เปิดหน้าจริง ↗</a></div>
  <div className={"owner-visual-fields"+(played?" is-playing":"")} ref={fieldsRef}>
   {plan.fields.map((field,i)=><div key={i} className="owner-visual-field" style={{animationDelay:Math.min(i*180,1000)+"ms"}}><small>{field.label}</small>{field.before!==undefined&&<del>{show(field.before)}</del>}<div className="owner-visual-input">{show(field.after)}</div></div>)}
  </div>
  <ol className="owner-visual-steps" aria-live="polite">{visualSteps(phase,plan.verb,plan.completionLabel).map(step=><li key={step.label} data-state={step.state}><span aria-hidden="true">{step.state==="done"?"✓":step.state==="failed"?"!":step.state==="active"?"◌":"○"}</span>{step.label}</li>)}</ol>
  {error&&<p role="alert" className="owner-visual-error">{error}</p>}
 </section>;
}
