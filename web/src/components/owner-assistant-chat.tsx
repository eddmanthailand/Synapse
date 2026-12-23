"use client";
import {useEffect,useRef,useState,type FormEvent,type ChangeEvent} from "react";
import {collectOwnerAssistantContext,applyOwnerAssistantDraft} from "@/lib/owner-assistant-bridge";
import {attachmentAccept,prepareOwnerAttachment,type OwnerAttachment} from "@/lib/owner-assistant-files";
import {availabilityCommand,availabilityTime,unknownReturnTime,writeAvailability,type AvailabilityCommand} from "@/lib/business-availability";
import type {AssistantContext,AssistantChange,AssistantResult} from "@/lib/owner-assistant-context";
type ChatMessage={id?:string;role:"user"|"assistant"|"notice";path?:string;text:string;files?:string[];context?:AssistantContext;changes?:AssistantChange[];applied?:boolean;availability?:AvailabilityCommand};
type Recognition={lang:string;continuous:boolean;interimResults:boolean;start:()=>void;stop:()=>void;abort:()=>void;onresult:((e:{resultIndex:number;results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>})=>void)|null;onend:(()=>void)|null;onerror:((e:{error:string})=>void)|null};
type SpeechWindow=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
export default function OwnerAssistantChat({screen}:{screen:"profile"|"catalog"|"showcase"|"mobile"}){
 const [messages,setMessages]=useState<ChatMessage[]>([]),[text,setText]=useState(""),[attachments,setAttachments]=useState<OwnerAttachment[]>([]),[busy,setBusy]=useState(false),[loadingFiles,setLoadingFiles]=useState(false),[error,setError]=useState(""),[listening,setListening]=useState(false),[speechSupported,setSpeechSupported]=useState(false),[historyIssue,setHistoryIssue]=useState(false),[pendingClose,setPendingClose]=useState(false);
 const speech=useRef<Recognition|null>(null),fileInput=useRef<HTMLInputElement>(null),bottom=useRef<HTMLDivElement>(null),live=useRef(true);
 useEffect(()=>{live.current=true;const w=window as SpeechWindow;setSpeechSupported(!!(w.SpeechRecognition||w.webkitSpeechRecognition));return()=>{live.current=false;speech.current?.abort();speech.current=null;};},[]);
 useEffect(()=>{
  let alive=true;
  const load=async()=>{try{const r=await fetch("/api/admin/owner-assistant-history",{cache:"no-store"});if(!r.ok){if(alive)setHistoryIssue(true);return;}
   const data=await r.json() as {messages:{request_id:string;role:"user"|"assistant"|"notice";body:string;file_names:string[];target_path?:string}[]};
   if(!alive||!Array.isArray(data.messages))return;setHistoryIssue(false);
   setMessages(previous=>{
    const fromServer:ChatMessage[]=data.messages.map(m=>{const id=m.request_id+":"+m.role;return previous.find(p=>p.id===id)??{id,role:m.role,text:m.body,files:m.file_names,path:m.target_path};});
    const ids=new Set(fromServer.map(m=>m.id));const next=[...fromServer,...previous.filter(p=>!p.id||!ids.has(p.id))].slice(-80);return next.length===previous.length&&next.every((m,i)=>m===previous[i])?previous:next;
   });
  }catch{if(alive)setHistoryIssue(true);}};
  void load();const timer=window.setInterval(load,25000);window.addEventListener("focus",load);
  return()=>{alive=false;window.clearInterval(timer);window.removeEventListener("focus",load);};
 },[]);
 useEffect(()=>{bottom.current?.scrollIntoView({block:"nearest"});},[messages,busy]);
 async function selectFiles(e:ChangeEvent<HTMLInputElement>){
  const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value="";
  if(attachments.length+files.length>3){setError("แนบได้สูงสุด 3 ไฟล์");return;}
  setLoadingFiles(true);setError("");
  try{const prepared:OwnerAttachment[]=[];for(const f of files)prepared.push(await prepareOwnerAttachment(f));
   if([...attachments,...prepared].filter(f=>f.kind==="image").length>1)throw Error("แนบรูปได้ครั้งละหนึ่งภาพ");
   setAttachments(a=>[...a,...prepared]);
  }catch(e){setError(e instanceof Error?e.message:"อ่านไฟล์ไม่สำเร็จ");}finally{setLoadingFiles(false);}
 }
 function toggleSpeech(){
  if(speech.current){speech.current.stop();return;}
  const w=window as SpeechWindow,Ctor=w.SpeechRecognition||w.webkitSpeechRecognition;
  if(!Ctor){setError("เบราว์เซอร์นี้ไม่รองรับการถอดเสียง กรุณาพิมพ์ข้อความหรือใช้คีย์บอร์ดเสียง");return;}
  setError("");const r=new Ctor();r.lang="th-TH";r.continuous=true;r.interimResults=false;
  r.onresult=e=>{let value="";for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)value+=" "+e.results[i][0].transcript;if(value.trim())setText(s=>(s.trimEnd()+" "+value.trim()).trim().slice(0,4000));};
  r.onerror=e=>{setError(e.error==="not-allowed"?"กรุณาอนุญาตไมโครโฟนในเบราว์เซอร์":"ถอดเสียงไม่สำเร็จ กรุณาลองใหม่หรือพิมพ์");};
  r.onend=()=>{if(live.current)setListening(false);speech.current=null;};
  try{r.start();speech.current=r;setListening(true);}catch{speech.current=null;setError("เปิดไมโครโฟนไม่สำเร็จ");}
 }
 async function send(e:FormEvent){
  e.preventDefault();if(busy||loadingFiles||listening||(!text.trim()&&!attachments.length))return;
  const direct=attachments.length?null:availabilityCommand(text);
  const inferred=pendingClose&&!attachments.length&&!direct?availabilityCommand("ปิดร้านถึง "+text):null;
  const command=direct??(pendingClose&&!attachments.length&&unknownReturnTime(text)?{mode:"closed" as const,until:null}:inferred&&inferred!=="needs_time"?inferred:null);
  if(command){
    const prompt=text.trim();setText("");setError("");
    if(command==="needs_time"){const close=!/เปิดร้านชั่วคราว/.test(prompt);setPendingClose(close);setMessages(m=>[...m,{role:"user",text:prompt},{role:"assistant",text:close?"จะกลับมากี่โมงคะ? หากยังไม่แน่ใจ พิมพ์ว่า ยังไม่ทราบเวลากลับ ได้เลย":"ต้องการเปิดชั่วคราวถึงกี่โมงคะ?"}]);return;}
    setPendingClose(false);
    const label=command.mode==="clear"?"กลับไปใช้เวลาทำการปกติ":(command.mode==="closed"?"ไม่สะดวกพบลูกค้าชั่วคราว":"เปิดชั่วคราว")+(command.until?" ถึง "+availabilityTime(command.until):" จนกว่าจะเปิดเอง (ยังไม่ทราบเวลากลับ)");
    setMessages(m=>[...m,{role:"user",text:prompt},{role:"assistant",text:"ขอทวนสถานะ: "+label+" (ไม่แก้ตารางประจำสัปดาห์) กรุณากดยืนยันค่ะ",availability:command}]);return;
  }
  const context:AssistantContext|null=screen==="mobile"?{kind:"management",target:"mobile",title:"บริหารร้าน",fields:[]}:collectOwnerAssistantContext(screen);
  if(!context){setError("ยังไม่มีฟอร์มพร้อมให้ AI ตรวจ กรุณาเปิดหน้าข้อมูลธุรกิจหรือสินค้า");return;}
  setError("");setBusy(true);
  const requestId=crypto.randomUUID(),prompt=text.trim(),files=[...attachments],message:ChatMessage={id:requestId+":user",role:"user",text:prompt||"ช่วยอ่านไฟล์แนบ",files:files.map(f=>f.name)};
  setMessages(m=>[...m,message]);setText("");setAttachments([]);
  try{const res=await fetch("/api/admin/owner-assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestId,context,message:prompt,attachments:files,history:messages.filter(m=>m.role==="assistant"||m.role==="user").slice(-6).map(m=>({role:m.role,text:m.text}))})});
   const result=await res.json() as AssistantResult&{error?:string;historySaved?:boolean};if(!res.ok||!result.reply)throw Error(result.error||"AI ตอบไม่สำเร็จ");
   if(live.current){setMessages(m=>[...m.filter(x=>x.id!==requestId+":assistant"),{id:requestId+":assistant",role:"assistant",text:result.reply,changes:result.changes,context}]);if(result.historySaved===false)setError("ตอบแล้ว แต่ยังซิงก์ประวัติไม่สำเร็จ");}
  }catch(e){if(live.current){setError(e instanceof Error?e.message:"เชื่อม AI ไม่สำเร็จ");setText(prompt);setAttachments(files);}}finally{if(live.current)setBusy(false);}
 }
 async function applyAvailability(index:number){
  const target=messages[index],cmd=target?.availability;if(!cmd||busy)return;
  setBusy(true);setError("");
  try{await writeAvailability(cmd);window.dispatchEvent(new Event("owner-availability-changed"));setMessages(m=>m.map(x=>x===target?{...x,applied:true}:x));}
  catch(e){setError(e instanceof Error?e.message:"เปลี่ยนสถานะไม่สำเร็จ");}
  finally{setBusy(false);}
 }
 function apply(index:number){
  const m=messages[index];if(!m.context||!m.changes?.length)return;
  if(!applyOwnerAssistantDraft(m.context,m.changes)){setError("ฟอร์มหรือข้อมูลเปลี่ยนแล้ว กรุณาขอให้ AI ตรวจอีกครั้งก่อนเติมร่าง");return;}
  setError("");setMessages(old=>old.map((x,i)=>i===index?{...x,applied:true}:x));
 }
 return <div className="owner-assistant-chat">
  <div className="owner-assistant-thread" role="log" aria-live="polite">
   {historyIssue&&<small role="status">ยังโหลดประวัติไม่ได้ จะลองซิงก์อีกครั้ง</small>}
   {!messages.length&&<div className="admin-assistant-intro"><h3>ให้ช่วยอะไรดีคะ?</h3><p>ช่วยตรวจข้อมูลที่กรอก ร่างข้อความ หรืออ่านรูปและเอกสารประกอบได้ โดยยังไม่บันทึกแทนคุณ</p>
    <button type="button" onClick={()=>setText("ตรวจข้อมูลร้านว่ามีอะไรขาด")}>ตรวจข้อมูลที่ยังขาด</button></div>}
   {messages.map((m,i)=><div className={"owner-assistant-bubble "+m.role} key={i}><small>{m.role==="user"?"คุณ":m.role==="notice"?"แจ้งเตือนจากระบบ":"AI ผู้ช่วย"}</small><p>{m.text}</p>{m.path&&<a href={m.path}>เปิดดูรายละเอียด →</a>}{m.files?.map(f=><small className="owner-assistant-file" key={f}>📎 {f}</small>)}
    {m.availability&&<div className="owner-assistant-proposal"><button type="button" disabled={m.applied||busy} onClick={()=>void applyAvailability(i)}>{m.applied?"อัปเดตสถานะแล้ว":"ยืนยันเปลี่ยนสถานะร้าน"}</button><small>บันทึกทันทีโดยไม่แก้ฟอร์มอื่น</small></div> }{!!m.changes?.length&&<div className="owner-assistant-proposal"><strong>ร่างที่จะเติม · {m.context?.title}</strong>{m.changes.map(c=><div key={c.key}><b>{c.label}</b><del>{c.before||"ยังไม่ได้กรอก"}</del><span>{c.value}</span></div>)}<button type="button" disabled={m.applied} onClick={()=>apply(i)}>{m.applied?"เติมร่างแล้ว":"เติมลงฟอร์มนี้"}</button><small>ต้องกดบันทึกในฟอร์มอีกครั้ง</small></div>}</div>)}
   {busy&&<p role="status">กำลังอ่านข้อมูลและเตรียมคำตอบ…</p>}<div ref={bottom}/>
  </div>
  <form onSubmit={send} className="owner-assistant-compose">
   {error&&<p role="alert" className="owner-assistant-error">{error}</p>}
   {attachments.length>0&&<div className="owner-assistant-files">{attachments.map((f,i)=><span key={i}>{f.name}<button type="button" aria-label={"เอา "+f.name+" ออก"} onClick={()=>setAttachments(a=>a.filter((_,n)=>i!==n))}>×</button></span>)}</div>}
   <textarea aria-label="ข้อความถึง AI ผู้ช่วย" value={text} maxLength={4000} rows={2} onChange={e=>setText(e.target.value)} placeholder="ถามหรือบอกข้อมูลให้ AI ช่วยกรอก…" onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit();}}}/>
   <div className="owner-assistant-compose-actions"><input type="file" ref={fileInput} multiple accept={attachmentAccept} hidden onChange={selectFiles}/>
    <button type="button" title="แนบรูปหรือไฟล์ (PDF Word Excel CSV TXT)" disabled={busy||loadingFiles} onClick={()=>fileInput.current?.click()} aria-label="แนบไฟล์">📎 {loadingFiles?"กำลังอ่าน":"แนบไฟล์"}</button>
    <button type="button" title={speechSupported?"กดพูดแล้วตรวจข้อความก่อนส่ง":"เบราว์เซอร์ไม่รองรับไมค์ ใช้แป้นพิมพ์เสียงได้"} aria-pressed={listening} onClick={toggleSpeech} disabled={busy} aria-label={listening?"หยุดพูด":"พูดเป็นข้อความ"}>🎙 {listening?"หยุด":"พูด"}</button>
    <button type="submit" disabled={busy||loadingFiles||listening||(!text.trim()&&!attachments.length)}>ส่ง</button>
   </div><small>ใช้ AI Credit · ไฟล์ส่งให้ AI อ่านเมื่อกดส่งเท่านั้น</small>
  </form>
 </div>;
}
