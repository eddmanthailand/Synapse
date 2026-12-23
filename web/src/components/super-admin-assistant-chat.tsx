"use client";
import AssistantActionMenu,{AssistantIcon} from "@/components/assistant-action-menu";
import {useRef,useState,useEffect,type FormEvent} from "react";
import {usePathname,useRouter} from "next/navigation";
import {superAdminNavigate,type AdminChatMessage,type AdminModelProposal} from "@/lib/super-admin-capabilities";
type Message=AdminChatMessage&{costUsd?:number|null;proposal?:AdminModelProposal;applied?:boolean};
export default function SuperAdminAssistantChat(){
 const path=usePathname(),router=useRouter(),[messages,setMessages]=useState<Message[]>([]),[text,setText]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const bottom=useRef<HTMLDivElement>(null),composer=useRef<HTMLTextAreaElement>(null),sending=useRef(false);
 useEffect(()=>{const el=composer.current;if(!el)return;el.style.height="auto";el.style.height=Math.min(120,Math.max(42,el.scrollHeight))+"px";},[text]);
 useEffect(()=>{bottom.current?.scrollIntoView({block:"nearest"});},[messages,busy]);
 async function send(e:FormEvent){
  e.preventDefault();const message=text.trim();if(!message||sending.current)return;
  setError("");const navigation=superAdminNavigate(message);
  if(navigation){
   setMessages(m=>[...m,{role:"user",text:message},{role:"assistant",text:navigation.href?"เปิด "+navigation.label+" ให้แล้วค่ะ":"เมนู "+navigation.label+" ยังไม่เปิดใช้งานค่ะ"}].slice(-40) as Message[]);setText("");
   if(navigation.href)router.push(navigation.href);return;
  }
  sending.current=true;setBusy(true);setMessages(m=>[...m,{role:"user",text:message}].slice(-40) as Message[]);setText("");
  try{
   const r=await fetch("/api/admin/super-admin-assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message,path,history:messages.slice(-20).map(({role,text})=>({role,text}))})});
   const result=await r.json();if(!r.ok)throw Error(result.error||"ส่งข้อความไม่ได้");
   setMessages(m=>[...m,{role:"assistant",text:result.reply,costUsd:result.costUsd,proposal:result.proposal}].slice(-40) as Message[]);
  }catch(e){setError(e instanceof Error?e.message:"ส่งข้อความไม่ได้");setText(message);setMessages(messages);}
  finally{sending.current=false;setBusy(false);}
 }
 async function confirm(index:number){
  const m=messages[index];if(!m?.proposal||m.applied||sending.current)return;
  sending.current=true;setBusy(true);setError("");
  try{const {before,...payload}=m.proposal;void before;
   const r=await fetch("/api/admin/ai-model",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}),d=await r.json();
   if(!r.ok)throw Error(d.error||"บันทึกไม่สำเร็จ");
   setMessages(old=>old.map((x,i)=>i===index?{...x,applied:true}:x));router.refresh();
   window.dispatchEvent(new CustomEvent("synapse-admin-model-changed",{detail:d.setting}));
  }catch(e){setError(e instanceof Error?e.message:"บันทึกไม่ได้");}finally{sending.current=false;setBusy(false);}
 }
 return <div className="admin-assistant-body super-admin-assistant-body">
  <div className="owner-assistant-chat owner-chat-clean">
  <div className="owner-chat-toolbar"><div className="owner-chat-toolbar-start"><span className="owner-chat-caption">ผู้ช่วยระดับแพลตฟอร์ม</span></div><AssistantActionMenu label="ตัวเลือกบทสนทนา" icon="more" actions={[{id:"new",label:"เริ่มบทสนทนาใหม่",icon:"new",disabled:busy,onSelect:()=>{setMessages([]);setError("");setText("");}}]}/></div>
  <div className="owner-assistant-thread" aria-live="polite" role="log">
   {!messages.length&&<div className="owner-chat-empty"><h3>ให้ช่วยอะไรดีคะ?</h3><p>ถามการตั้งค่า หรือสั่งเปิดเมนูได้เลย</p></div>}
   {messages.map((m,i)=><div className={"owner-assistant-bubble "+m.role} key={i}><small>{m.role==="user"?"คุณ":"AI ผู้ช่วย"}</small><p>{m.text}</p>{typeof m.costUsd==="number"&&<small>ต้นทุนจริง US$ {m.costUsd.toFixed(6)}</small>}{m.proposal&&<div className="owner-assistant-proposal"><strong>{m.proposal.profile}</strong>{(["modelId","backupModelId","markupMultiplier"] as const).filter(k=>m.proposal!.before[k]!==m.proposal![k]).map(k=><div key={k}><b>{k}</b><del>{String(m.proposal!.before[k]??"ไม่ตั้ง")}</del><span>{String(m.proposal![k]??"ไม่ตั้ง")}</span></div>)}<button type="button" disabled={busy||m.applied} onClick={()=>void confirm(i)}>{m.applied?"บันทึกแล้ว":"ยืนยันปรับการตั้งค่า"}</button></div>}</div>)}
   {busy&&<p role="status">กำลังรอคำตอบ…</p>}<div ref={bottom}/>
  </div>
  <form onSubmit={send} className="owner-assistant-compose">
   {error&&<p role="alert" className="owner-assistant-error">{error}</p>}
   <div className="owner-chat-composer-row"><textarea ref={composer} aria-label="ข้อความถึง AI ผู้ช่วย Super Admin" rows={1} maxLength={4000} value={text} onChange={e=>setText(e.target.value)} placeholder="พิมพ์ข้อความ…" onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit();}}}/><button type="submit" className="owner-chat-icon owner-chat-send" aria-label="ส่งข้อความ" disabled={busy||!text.trim()}><AssistantIcon name="send"/></button></div>
   <small className="owner-chat-credit-note">ต้นทุน OpenRouter โดยตรง · ไม่หัก AI Credit ของ Owner · ประวัติชั่วคราว</small>
  </form></div></div>;
}
