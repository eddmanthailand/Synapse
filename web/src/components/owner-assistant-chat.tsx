"use client";
import {imageCommand} from "@/lib/owner-image-generation";
import OwnerImagePanel from "@/components/owner-image-panel";
import AssistantActionMenu,{AssistantIcon,type AssistantMenuAction} from "@/components/assistant-action-menu";
import {useEffect,useRef,useState,type FormEvent,type ChangeEvent,type ReactNode} from "react";
import {collectOwnerAssistantContext,applyOwnerAssistantDraft} from "@/lib/owner-assistant-bridge";
import {attachmentAccept,prepareOwnerAttachment,type OwnerAttachment} from "@/lib/owner-assistant-files";
import {availabilityCommand,availabilityTime,unknownReturnTime,writeAvailability,type AvailabilityCommand} from "@/lib/business-availability";
import type {AssistantContext,AssistantChange,AssistantResult} from "@/lib/owner-assistant-context";
import {ownerNavigationCommand} from "@/lib/owner-capabilities";
import {prepareBusinessLogo} from "@/lib/business-logo-client";
import {isLogoMime,type PreparedLogo} from "@/lib/business-logo";
import {extractTabularCustomers} from "@/lib/owner-customer-import-file";
import type {ImportRow,CustomerInput} from "@/lib/owner-customers";
import type {Proposal} from "@/lib/owner-assistant-actions";
type HistoryMessage={request_id:string;role:"user"|"assistant"|"notice";body:string;file_names:string[];target_path?:string};
type HistoryPage={conversationId:string;messages:HistoryMessage[];hasMore:boolean;nextOffset:number};
const historyMessage=(m:HistoryMessage):ChatMessage=>({id:m.request_id+":"+m.role,role:m.role,text:m.body,files:m.file_names,path:m.target_path});
type ChatMessage={id?:string;role:"user"|"assistant"|"notice";path?:string;text:string;files?:string[];context?:AssistantContext;changes?:AssistantChange[];applied?:boolean;availability?:AvailabilityCommand;logo?:{prepared:PreparedLogo;version:string|null};proposal?:Proposal;customerPreview?:{previewId:string;rows:ImportRow[];indices:number[]};jobProposal?:{title:string;action:Record<string,unknown>};jobResolution?:string;line?:{userId:string;channel?:"line"|"web";text:string;requestId:string;label:string}};
type Recognition={lang:string;continuous:boolean;interimResults:boolean;start:()=>void;stop:()=>void;abort:()=>void;onresult:((e:{resultIndex:number;results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>})=>void)|null;onend:(()=>void)|null;onerror:((e:{error:string})=>void)|null};
type SpeechWindow=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
export default function OwnerAssistantChat({screen,initialRoom,toolbarStart,utilityActions=[],toolbarStatus}:{screen:"profile"|"catalog"|"showcase"|"mobile";initialRoom?:{id:string;label:string}|null;toolbarStart?:ReactNode;utilityActions?:AssistantMenuAction[];toolbarStatus?:ReactNode}){
 const [imagesOpen,setImagesOpen]=useState(false),[imagePrompt,setImagePrompt]=useState(""),[imageFiles,setImageFiles]=useState<File[]>([]),[imageContinue,setImageContinue]=useState(false);
 const [messages,setMessages]=useState<ChatMessage[]>([]),[text,setText]=useState(""),[attachments,setAttachments]=useState<OwnerAttachment[]>([]),[busy,setBusy]=useState(false),[loadingFiles,setLoadingFiles]=useState(false),[error,setError]=useState(""),[listening,setListening]=useState(false),[speechSupported,setSpeechSupported]=useState(false),[historyIssue,setHistoryIssue]=useState(false),[pendingClose,setPendingClose]=useState(false);
 const [conversationId,setConversationId]=useState(""),[hasEarlier,setHasEarlier]=useState(false),[archiveMore,setArchiveMore]=useState(true),[historyBusy,setHistoryBusy]=useState(false);
 const currentConversation=useRef(""),historyOffset=useRef(40),archiveOffset=useRef(0),historyRevision=useRef(0),loadingHistory=useRef(false),scrollHistory=useRef(false),expandedHistory=useRef(false);
 const [rooms,setRooms]=useState<{id:string;label:string}[]>([]),[room,setRoom]=useState(""),[roomPicking,setRoomPicking]=useState(false);
 useEffect(()=>{if(initialRoom){setRoom(initialRoom.id);setRooms(r=>r.some(x=>x.id===initialRoom.id)?r:[initialRoom,...r]);setRoomPicking(true);setText("ช่วยร่างข้อความตอบลูกค้าจากประวัติและข้อมูลร้าน");}},[initialRoom]);
 async function loadRooms(){setRoomPicking(true);try{const r=await fetch("/api/admin/line-test-inbox",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error);const ids=[...new Set<string>((d.messages??[]).filter((m:{from:string})=>m.from==="customer").map((m:{line_user_id:string})=>m.line_user_id))].slice(0,30);const lineRooms=await Promise.all(ids.map(async id=>{try{const res=await fetch("/api/admin/line-test-inbox/profile?userId="+encodeURIComponent(id)),p=await res.json();return {id,label:(p.profile?.displayName??"LINE")+" · "+id.slice(-8)}}catch{return {id,label:"LINE · "+id.slice(-8)}}}));let webRooms:{id:string;label:string}[]=[];try{const web=await fetch("/api/admin/web-chat",{cache:"no-store"}),d=await web.json();if(web.ok&&Array.isArray(d.customers))webRooms=d.customers.slice(0,30).map((c:{id:string;display_name:string})=>({id:"web:"+c.id,label:"Web · "+c.display_name}));}catch{}setRooms([...lineRooms,...webRooms]);}catch{setError("โหลดรายชื่อลูกค้าไม่สำเร็จ")}}
 const originals=useRef(new Map<string,File>());
 const speech=useRef<Recognition|null>(null),fileInput=useRef<HTMLInputElement>(null),composer=useRef<HTMLTextAreaElement>(null),bottom=useRef<HTMLDivElement>(null),live=useRef(true);
 useEffect(()=>{const pending=sessionStorage.getItem("synapse-assistant-filter-result");if(pending){sessionStorage.removeItem("synapse-assistant-filter-result");setMessages(m=>[...m,{role:"assistant",text:pending}]);}live.current=true;const w=window as SpeechWindow;setSpeechSupported(!!(w.SpeechRecognition||w.webkitSpeechRecognition));return()=>{live.current=false;speech.current?.abort();speech.current=null;};},[]);
 useEffect(()=>{
  let alive=true;
  const load=async()=>{if(loadingHistory.current)return;const revision=historyRevision.current;try{const r=await fetch("/api/admin/owner-assistant-history",{cache:"no-store"});if(!r.ok){if(alive)setHistoryIssue(true);return;}
   const data=await r.json() as HistoryPage;
   if(!alive||revision!==historyRevision.current||!Array.isArray(data.messages)||!data.conversationId)return;
   setHistoryIssue(false);
   const previousId=currentConversation.current,changed=!!previousId&&previousId!==data.conversationId;
   currentConversation.current=data.conversationId;setConversationId(data.conversationId);
   if(!previousId||changed){historyOffset.current=data.nextOffset;archiveOffset.current=0;setHasEarlier(data.hasMore);setArchiveMore(true);expandedHistory.current=false;}else if(!expandedHistory.current){setHasEarlier(data.hasMore);historyOffset.current=data.nextOffset;}
   setMessages(previous=>{
    const prior=changed?[]:previous,fromServer=data.messages.map(m=>{const next=historyMessage(m);return prior.find(p=>p.id===next.id)??next;});
    const ids=new Set(fromServer.map(m=>m.id));const first=prior.findIndex(p=>p.id&&ids.has(p.id));
    const merged=first>=0?[...prior.slice(0,first),...fromServer,...prior.slice(first).filter(p=>!p.id||!ids.has(p.id))]:[...fromServer,...prior];
    const next=expandedHistory.current?merged:merged.slice(-40);
    return next.length===previous.length&&next.every((m,i)=>m===previous[i])?previous:next;
   });
  }catch{if(alive)setHistoryIssue(true);}};
  void load();const timer=window.setInterval(load,25000);window.addEventListener("focus",load);
  return()=>{alive=false;window.clearInterval(timer);window.removeEventListener("focus",load);};
 },[]);
 useEffect(()=>{if(scrollHistory.current){scrollHistory.current=false;return;}bottom.current?.scrollIntoView({block:"nearest"});},[messages,busy]);
 async function loadEarlier(archive=false){if(loadingHistory.current||busy||!conversationId)return;loadingHistory.current=true;setHistoryBusy(true);setError("");
  try{const offset=archive?archiveOffset.current:historyOffset.current;
   const r=await fetch("/api/admin/owner-assistant-history?offset="+offset+(archive?"&archive=1":""),{cache:"no-store"}),data=await r.json() as HistoryPage&{error?:string};
   if(!r.ok||data.conversationId!==currentConversation.current)throw Error(data.error||"บทสนทนาเปลี่ยนแล้ว");
   if(archive){archiveOffset.current=data.nextOffset;setArchiveMore(data.hasMore);}else{historyOffset.current=data.nextOffset;setHasEarlier(data.hasMore);}
   expandedHistory.current=true;scrollHistory.current=true;setMessages(previous=>{const ids=new Set(previous.map(p=>p.id));return [...data.messages.map(historyMessage).filter(m=>!ids.has(m.id)),...previous];});
  }catch(e){setError(e instanceof Error?e.message:"โหลดประวัติเก่าไม่ได้");}finally{loadingHistory.current=false;setHistoryBusy(false);}
 }
 async function newConversation(){if(loadingHistory.current||busy)return;loadingHistory.current=true;historyRevision.current++;setHistoryBusy(true);setError("");
  try{const r=await fetch("/api/admin/owner-assistant-history",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"new"})}),data=await r.json();
   if(!r.ok||typeof data.conversationId!=="string")throw Error(data.error||"เริ่มบทสนทนาใหม่ไม่ได้");
   currentConversation.current=data.conversationId;setConversationId(data.conversationId);historyOffset.current=40;archiveOffset.current=0;setHasEarlier(false);setArchiveMore(true);expandedHistory.current=false;setMessages([]);setRoom("");setRoomPicking(false);setPendingClose(false);setText("");setAttachments([]);originals.current.clear();
  }catch(e){setError(e instanceof Error?e.message:"เริ่มบทสนทนาใหม่ไม่ได้");}finally{loadingHistory.current=false;setHistoryBusy(false);}
 }
 async function selectFiles(e:ChangeEvent<HTMLInputElement>){
  const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value="";await addFiles(files);}
 async function addFiles(files:File[]){if(busy||loadingFiles)return;
  if(attachments.length+files.length>3){setError("แนบได้สูงสุด 3 ไฟล์");return;}
  setLoadingFiles(true);setError("");
  try{const prepared:OwnerAttachment[]=[];for(const f of files){if(isLogoMime(f.type)){if(f.type==="image/svg+xml"){await prepareBusinessLogo(f);prepared.push({kind:"text",name:f.name,text:"ไฟล์ SVG แนบสำหรับเปลี่ยนโลโก้เท่านั้น"});}else prepared.push(await prepareOwnerAttachment(f));originals.current.set(f.name,f);}else prepared.push(await prepareOwnerAttachment(f));}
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
  const imageIntent=room||roomPicking?null:imageCommand(text);
  if(imageIntent&&attachments.every(a=>a.kind==="image")){
   const refs=attachments.map(a=>originals.current.get(a.name)).filter((f):f is File=>!!f);
   if(refs.length!==attachments.length){setError("กรุณาแนบต้นฉบับรูปอีกครั้ง");return;}
   setImagePrompt(text);setImageFiles(refs);setImageContinue(imageIntent==="edit");setImagesOpen(true);setText("");setAttachments([]);return;
  }
  if(attachments.length===1&&/(?:เปลี่ยน|อัปเดต|ใช้|ตั้ง|ใส่|แก้).*โลโก้|โลโก้.*(?:ใหม่|นี้)/i.test(text)){const file=originals.current.get(attachments[0].name);if(!file){setError("กรุณาแนบโลโก้ต้นฉบับ");return;}setBusy(true);setError("");try{const [prepared,r]=await Promise.all([prepareBusinessLogo(file),fetch("/api/admin/business-sandbox?template=make-to-order",{cache:"no-store"})]);const data=await r.json();if(!r.ok)throw Error(data.error);setMessages(m=>[...m,{role:"user",text:text.trim(),files:[file.name]},{role:"assistant",text:"พร้อมเปลี่ยนโลโก้เป็นไฟล์ "+file.name+" กรุณายืนยันค่ะ",logo:{prepared,version:data.updatedAt??null}}]);setText("");setAttachments([]);originals.current.clear();}catch(e){setError(e instanceof Error?e.message:"เตรียมโลโก้ไม่ได้")}finally{setBusy(false)}return;}
  if(attachments.length&&/นำเข้า|เพิ่มลูกค้า|รายชื่อลูกค้า|บันทึกลูกค้า/.test(text)&&attachments.every(a=>a.kind==="text"&&/\.(xlsx|csv|tsv)$/i.test(a.name))){let rows:Record<string,string>[]|null=null;try{rows=attachments.flatMap(a=>a.kind==="text"?extractTabularCustomers(a.name,a.text):[])}catch{}if(rows){setBusy(true);setError("");try{const r=await fetch("/api/admin/owner-customers/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"preview",rows})}),d=await r.json();if(!r.ok)throw Error(d.error||"ตรวจลูกค้าไม่สำเร็จ");setMessages(m=>[...m,{role:"user",text:text.trim(),files:attachments.map(a=>a.name)},{role:"assistant",text:"ตรวจรายชื่อแล้ว กรุณาเลือกรายการใหม่ที่ต้องการเพิ่มค่ะ",customerPreview:{previewId:d.previewId,rows:d.rows,indices:d.rows.filter((r:ImportRow)=>r.status==="new").map((r:ImportRow)=>r.index)}}]);setText("");setAttachments([]);}catch(e){setError(e instanceof Error?e.message:"นำเข้าไม่สำเร็จ")}finally{setBusy(false)}return;}}
  const nav=attachments.length?null:ownerNavigationCommand(text);if(nav){sessionStorage.setItem("synapse-keep-assistant","1");location.assign(nav.path);return;}
  if(!attachments.length&&/(?:เครดิต|credit).*(?:คงเหลือ|เหลือ|ยอด)|(?:ยอด|เหลือ).*เครดิต/i.test(text)){setBusy(true);setError("");try{const r=await fetch("/api/admin/ai-credit-test",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error||"อ่านเครดิตไม่ได้");const value=Math.max(0,Number(d.summary.balance_microthb)-Number(d.summary.held_microthb))/1_000_000;setMessages(m=>[...m,{role:"user",text:text.trim()},{role:"assistant",text:"เครดิตพร้อมใช้ "+value.toLocaleString("th-TH",{minimumFractionDigits:2,maximumFractionDigits:6})+" บาท (บัญชีทดสอบ)",path:"/admin/ai-credit-preview"}]);setText("");}catch(e){setError(e instanceof Error?e.message:"อ่านเครดิตไม่ได้")}finally{setBusy(false)}return;}
  if(!attachments.length&&/พื้นที่.*(?:เหลือ|คงเหลือ)|(?:เหลือ|คงเหลือ).*พื้นที่/.test(text)){setBusy(true);setError("");try{const r=await fetch("/api/admin/owner-storage",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error||"อ่านพื้นที่ไม่ได้");setMessages(m=>[...m,{role:"user",text:text.trim()},{role:"assistant",text:"พื้นที่จัดเก็บคงเหลือ "+d.remaining+"%"}]);setText("");}catch(e){setError(e instanceof Error?e.message:"อ่านพื้นที่ไม่ได้")}finally{setBusy(false)}return;}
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
  const context:AssistantContext=(screen==="mobile"?null:collectOwnerAssistantContext(screen))??{kind:"management",target:"mobile",title:"บริหารร้าน",fields:[]};
  if(!context){setError("ยังไม่มีฟอร์มพร้อมให้ AI ตรวจ กรุณาเปิดหน้าข้อมูลธุรกิจหรือสินค้า");return;}
  setError("");setBusy(true);
  let selectedJob:string|undefined;window.dispatchEvent(new CustomEvent("synapse-owner-job-context",{detail:{accept:(j:{id?:string}|null)=>{selectedJob=j?.id}}}));
  if(!currentConversation.current||loadingHistory.current){setBusy(false);setError("กำลังโหลดบทสนทนา กรุณารอสักครู่");return;}
  const requestId=crypto.randomUUID(),prompt=text.trim(),files=[...attachments],message:ChatMessage={id:requestId+":user",role:"user",text:prompt||"ช่วยอ่านไฟล์แนบ",files:files.map(f=>f.name)};
  setMessages(m=>[...m,message]);setText("");setAttachments([]);
  try{const res=await fetch("/api/admin/owner-assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestId,conversationId:currentConversation.current,context,message:prompt,attachments:files,chatRoom:room||undefined,selectedJob})});
   const result=await res.json() as AssistantResult&{error?:string;historySaved?:boolean;proposal?:Proposal;line?:{userId:string;channel?:"line"|"web";text:string};customerRows?:CustomerInput[];jobResult?:{query:string;summary:unknown};jobProposal?:{title:string;action:Record<string,unknown>}};if(!res.ok||!result.reply)throw Error(result.error||"AI ตอบไม่สำเร็จ");
   let customerPreview:ChatMessage["customerPreview"];if(result.customerRows?.length){const preview=await fetch("/api/admin/owner-customers/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"preview",rows:result.customerRows})});const data=await preview.json();if(!preview.ok)throw Error(data.error||"ตรวจลูกค้าซ้ำไม่สำเร็จ");customerPreview={previewId:data.previewId,rows:data.rows,indices:data.rows.filter((r:ImportRow)=>r.status==="new").map((r:ImportRow)=>r.index)};}
   if(result.jobResult?.query){sessionStorage.setItem("synapse-assistant-filter-result",result.reply);sessionStorage.setItem("synapse-keep-assistant","1");location.assign("/admin/jobs-preview?"+result.jobResult.query);return;}
   if(live.current){setMessages(m=>[...m.filter(x=>x.id!==requestId+":assistant"),{id:requestId+":assistant",role:"assistant",text:result.reply,changes:result.changes,context,proposal:result.proposal,customerPreview,jobProposal:result.jobProposal,line:result.line?{...result.line,requestId:crypto.randomUUID(),label:rooms.find(x=>x.id===(result.line?.channel==="web"?"web:":"")+result.line?.userId)?.label??(result.line.channel==="web"?"Web · ":"LINE · ")+result.line.userId.slice(-8)}:undefined}]);if(result.historySaved===false)setError("ตอบแล้ว แต่ยังซิงก์ประวัติไม่สำเร็จ");}
  }catch(e){if(live.current){setError(e instanceof Error?e.message:"เชื่อม AI ไม่สำเร็จ");setText(prompt);setAttachments(files);}}finally{if(live.current)setBusy(false);}
 }
 async function applyAvailability(index:number){
  const target=messages[index],cmd=target?.availability;if(!cmd||busy)return;
  setBusy(true);setError("");
  try{await writeAvailability(cmd);window.dispatchEvent(new Event("owner-availability-changed"));setMessages(m=>m.map(x=>x===target?{...x,applied:true}:x));}
  catch(e){setError(e instanceof Error?e.message:"เปลี่ยนสถานะไม่สำเร็จ");}
  finally{setBusy(false);}
 }
 async function confirmLogo(i:number){const m=messages[i],p=m.logo;if(!p||m.applied||busy)return;setBusy(true);setError("");try{const url="/api/admin/business-sandbox?template=make-to-order",r=await fetch(url,{cache:"no-store"}),old=await r.json();if(!r.ok||old.updatedAt!==p.version)throw Error("ข้อมูลเปลี่ยนแล้ว กรุณาแนบไฟล์ใหม่");const form=new FormData();form.set("values",JSON.stringify({...old.data,expectedUpdatedAt:p.version}));form.set("original",p.prepared.original);form.set("small",p.prepared.small,"small.webp");form.set("display",p.prepared.display,"display.webp");form.set("width",String(p.prepared.width));form.set("height",String(p.prepared.height));const res=await fetch(url,{method:"PUT",body:form}),d=await res.json();if(!res.ok||!d.ok)throw Error(d.error||"เปลี่ยนโลโก้ไม่สำเร็จ");setMessages(old=>old.map(x=>x===m?{...x,applied:true}:x));window.dispatchEvent(new Event("owner-data-changed"));}catch(e){setError(e instanceof Error?e.message:"เปลี่ยนโลโก้ไม่ได้")}finally{setBusy(false)}}
 async function confirmCustomerImport(index:number){const m=messages[index],p=m.customerPreview;if(!p?.indices.length||m.applied||busy)return;setBusy(true);setError("");try{const r=await fetch("/api/admin/owner-customers/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"confirm",previewId:p.previewId,indices:p.indices,confirmed:true})}),d=await r.json();if(!r.ok)throw Error(d.error||"นำเข้าไม่สำเร็จ");setMessages(old=>old.map(x=>x===m?{...x,applied:true}:x));window.dispatchEvent(new Event("owner-data-changed"));}catch(e){setError(e instanceof Error?e.message:"นำเข้าไม่สำเร็จ")}finally{setBusy(false)}}
 async function confirmJob(index:number){const m=messages[index],p=m.jobProposal;if(!p||m.applied||busy)return;setBusy(true);setError("");try{const r=await fetch("/api/admin/owner-jobs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(p.action)}),d=await r.json();if(r.status===409&&d.outcome==="conflict"){setMessages(old=>old.map(x=>x===m?{...x,applied:true,jobResolution:String(d.message||"ข้อมูลเปลี่ยนแล้ว กรุณาตรวจสถานะล่าสุดและสั่งใหม่")}:x));setError("ข้อมูลเปลี่ยนแล้ว โปรดตรวจสถานะล่าสุดก่อนยืนยันใหม่");window.dispatchEvent(new Event("owner-data-changed"));return;}if(!r.ok)throw Error(d.error||"บันทึกงานไม่สำเร็จ");setMessages(old=>old.map(x=>x===m?{...x,applied:true,jobResolution:d.outcome==="already_current"?String(d.message||"สถานะนี้ถูกบันทึกแล้ว ไม่บันทึกซ้ำ"):String(d.message||"บันทึกงานแล้ว")}:x));window.dispatchEvent(new Event("owner-data-changed"));}catch(e){setError(e instanceof Error?e.message:"บันทึกงานไม่สำเร็จ")}finally{setBusy(false)}}
 async function execute(index:number,line=false){const m=messages[index];if(m.applied||busy)return;setBusy(true);setError("");try{const isWeb=line&&m.line?.channel==="web";const r=await fetch(isWeb?"/api/admin/web-chat":line?"/api/admin/line-test-inbox/send":"/api/admin/owner-assistant-action",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(isWeb?{customer:m.line!.userId,body:m.line!.text,request_id:m.line!.requestId}:line?m.line:{confirmed:true,action:m.proposal?.action,version:m.proposal?.version})}),d=await r.json();if(!r.ok||!(line&&!isWeb?d.status==="accepted":d.ok))throw Error(d.error??"ยังยืนยันผลไม่ได้");setMessages(old=>old.map(x=>x===m?{...x,applied:true}:x));if(!line)window.dispatchEvent(new Event("owner-data-changed"));}catch(e){setError(e instanceof Error?e.message:"ยังไม่สำเร็จ");}finally{setBusy(false);}}
 function apply(index:number){
  const m=messages[index];if(!m.context||!m.changes?.length)return;
  if(!applyOwnerAssistantDraft(m.context,m.changes)){setError("ฟอร์มหรือข้อมูลเปลี่ยนแล้ว กรุณาขอให้ AI ตรวจอีกครั้งก่อนเติมร่าง");return;}
  setError("");setMessages(old=>old.map((x,i)=>i===index?{...x,applied:true}:x));
 }
 // Keep the composer compact, growing only while the owner types a longer message.
 useEffect(()=>{const el=composer.current;if(!el)return;el.style.height="auto";el.style.height=Math.min(120,Math.max(42,el.scrollHeight))+"px";},[text]);
 const historyActions:AssistantMenuAction[]=[
  {id:"new",label:"เริ่มบทสนทนาใหม่",icon:"new",disabled:busy||historyBusy||!conversationId,onSelect:()=>void newConversation()},
  ...(hasEarlier?[{id:"earlier",label:"โหลดข้อความก่อนหน้า",icon:"history" as const,disabled:busy||historyBusy,onSelect:()=>void loadEarlier()}]:[]),
  ...(!hasEarlier&&archiveMore?[{id:"archive",label:"ดูบทสนทนาเดิม",description:"ไม่ใช้เป็นบริบทใหม่",icon:"history" as const,disabled:busy||historyBusy||!conversationId,onSelect:()=>void loadEarlier(true)}]:[]),
  ...utilityActions,
 ];
 const tools:AssistantMenuAction[]=[
  {id:"attach",label:loadingFiles?"กำลังอ่านไฟล์…":"แนบไฟล์หรือรูปภาพ",icon:"clip",disabled:busy||loadingFiles,onSelect:()=>fileInput.current?.click()},
  {id:"image",label:imagesOpen?"ปิดสร้างภาพ":"สร้าง / แก้ไขภาพ",icon:"image",disabled:busy,onSelect:()=>{setImagePrompt(text);setImageFiles([]);setImageContinue(false);setImagesOpen(v=>!v)}},
  {id:"customer",label:roomPicking?"ยกเลิกเลือกลูกค้า":"เลือกลูกค้า",icon:"customer",disabled:busy,onSelect:()=>{if(roomPicking){setRoomPicking(false);setRoom("")}else void loadRooms()}},
  {id:"inspect",label:"ตรวจข้อมูลที่ยังขาด",icon:"spark",disabled:busy,onSelect:()=>{setText("ตรวจข้อมูลร้านว่ามีอะไรขาด");composer.current?.focus()}},
 ];
 return <div className="owner-assistant-chat owner-chat-clean">
  <div className="owner-chat-toolbar"><div className="owner-chat-toolbar-start">{toolbarStart??<span className="owner-chat-caption">บทสนทนา</span>}</div><AssistantActionMenu label="ตัวเลือกบทสนทนา" icon="more" actions={historyActions}/></div>
  {toolbarStatus}
  <div className="owner-assistant-thread" role="log" aria-live="polite">
   {historyIssue&&<small role="status">ยังโหลดประวัติไม่ได้ จะลองซิงก์อีกครั้ง</small>}
   {!messages.length&&<div className="owner-chat-empty"><h3>ให้ช่วยอะไรดีคะ?</h3><p>พิมพ์คำถามหรือบอกสิ่งที่อยากให้ช่วยได้เลย</p></div>}
   {messages.map((m,i)=><div className={"owner-assistant-bubble "+m.role} key={i}><small>{m.role==="user"?"คุณ":m.role==="notice"?"แจ้งเตือนจากระบบ":"AI ผู้ช่วย"}</small><p>{m.text}</p>{m.path&&<a href={m.path}>เปิดดูรายละเอียด →</a>}{m.files?.map(f=><small className="owner-assistant-file" key={f}>📎 {f}</small>)}
    {m.logo&&<div className="owner-assistant-proposal"><strong>โลโก้ใหม่ · {m.logo.prepared.original.name}</strong><small>{m.logo.prepared.width} × {m.logo.prepared.height}</small><button type="button" disabled={busy||m.applied} onClick={()=>void confirmLogo(i)}>{m.applied?"เปลี่ยนโลโก้แล้ว":"ยืนยันเปลี่ยนโลโก้"}</button></div>}{m.customerPreview&&<div className="owner-assistant-proposal"><strong>ตรวจลูกค้าซ้ำก่อนนำเข้า</strong>{m.customerPreview.rows.map(r=><label key={r.index} style={{display:"block"}}><input type="checkbox" checked={m.customerPreview!.indices.includes(r.index)} disabled={r.status!=="new"||m.applied||busy} onChange={e=>setMessages(old=>old.map(x=>x===m?{...x,customerPreview:{...m.customerPreview!,indices:e.target.checked?[...m.customerPreview!.indices,r.index]:m.customerPreview!.indices.filter(i=>i!==r.index)}}:x))}/> {r.customer.display_name} · {r.customer.company||""} · {r.status==="new"?"ลูกค้าใหม่":r.status==="existing"?"ลูกค้าเดิม":"ตรวจสอบเพิ่ม"}<small>{r.reason}</small></label>)}<button type="button" disabled={busy||m.applied||!m.customerPreview.indices.length} onClick={()=>void confirmCustomerImport(i)}>{m.applied?"บันทึกลูกค้าแล้ว":"ยืนยันเพิ่มลูกค้า "+m.customerPreview.indices.length+" ราย"}</button></div>}{m.jobProposal&&<div className="owner-assistant-proposal"><strong>{m.jobProposal.title}</strong><p>{String(m.jobProposal.action.action)}</p>{Object.entries(m.jobProposal.action).filter(([k])=>!["id","expected_updated_at","confirmed","request_id","action"].includes(k)).map(([k,v])=><p key={k}>{k}: {typeof v==="string"?v:JSON.stringify(v)}</p>)}<button type="button" disabled={busy||m.applied} onClick={()=>void confirmJob(i)}>{m.applied?"ตรวจสอบแล้ว":"ยืนยันบันทึกงาน"}</button>{m.jobResolution&&<p role="status">{m.jobResolution}</p>}</div>}{m.proposal&&<div className="owner-assistant-proposal"><strong>{m.proposal.title}</strong>{m.proposal.changes.map((c,n)=><div key={n}><b>{c.label}</b><del>{typeof c.before==="string"?c.before:JSON.stringify(c.before)}</del><span>{typeof c.after==="string"?c.after:JSON.stringify(c.after)}</span></div>)}<button type="button" disabled={busy||m.applied} onClick={()=>void execute(i)}>{m.applied?"บันทึกแล้ว":"ยืนยันบันทึกข้อมูล"}</button></div>}{m.line&&<div className="owner-assistant-proposal"><strong>ตอบ {m.line.label}</strong><p>{m.line.text}</p><button type="button" disabled={busy||m.applied} onClick={()=>void execute(i,true)}>{m.applied?(m.line.channel==="web"?"ส่ง Web Chat แล้ว":"LINE รับคำขอแล้ว"):(m.line.channel==="web"?"ยืนยันส่งผ่าน Web Chat":"ส่งผ่าน Synapse · ใช้ Push")}</button><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(m.line!.text);setError("คัดลอกแล้ว")}catch{setError("คัดลอกไม่ได้")}}}>คัดลอกข้อความ</button>{m.line.channel!=="web"&&<a href="https://chat.line.biz/account/@381nncre" target="_blank" rel="noopener noreferrer">เปิด LINE OA ↗</a>}</div>}{m.availability&&<div className="owner-assistant-proposal"><button type="button" disabled={m.applied||busy} onClick={()=>void applyAvailability(i)}>{m.applied?"อัปเดตสถานะแล้ว":"ยืนยันเปลี่ยนสถานะร้าน"}</button><small>บันทึกทันทีโดยไม่แก้ฟอร์มอื่น</small></div> }{!!m.changes?.length&&<div className="owner-assistant-proposal"><strong>ร่างที่จะเติม · {m.context?.title}</strong>{m.changes.map(c=><div key={c.key}><b>{c.label}</b><del>{c.before||"ยังไม่ได้กรอก"}</del><span>{c.value}</span></div>)}<button type="button" disabled={m.applied} onClick={()=>apply(i)}>{m.applied?"เติมร่างแล้ว":"เติมลงฟอร์มนี้"}</button><small>ต้องกดบันทึกในฟอร์มอีกครั้ง</small></div>}</div>)}
   {busy&&<p role="status">กำลังอ่านข้อมูลและเตรียมคำตอบ…</p>}<div ref={bottom}/>
  </div>
  {imagesOpen&&<OwnerImagePanel key={imagePrompt} initialPrompt={imagePrompt||text} initialFiles={imageFiles} continueLatest={imageContinue} onClose={()=>setImagesOpen(false)}/>}
  <form onSubmit={send} className="owner-assistant-compose" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void addFiles(Array.from(e.dataTransfer.files));}}>
   {error&&<p role="alert" className="owner-assistant-error">{error}</p>}
   {attachments.length>0&&<div className="owner-assistant-files">{attachments.map((f,i)=><span key={i}>{f.name}<button type="button" aria-label={"เอา "+f.name+" ออก"} onClick={()=>setAttachments(a=>a.filter((_,n)=>i!==n))}>×</button></span>)}</div>}
   {roomPicking&&<div className="owner-chat-selected"><label>เลือกลูกค้า <select value={room} onChange={e=>setRoom(e.target.value)}><option value="">ไม่เลือก</option>{rooms.map(r=><option key={r.id} value={r.id}>{r.label}</option>)}</select></label><button type="button" className="owner-chat-dismiss" aria-label="ยกเลิกเลือกลูกค้า" onClick={()=>{setRoomPicking(false);setRoom("")}}>×</button></div>}
   <div className="owner-chat-composer-row">
    <input type="file" ref={fileInput} multiple accept={attachmentAccept+",image/svg+xml"} hidden onChange={selectFiles}/>
    <AssistantActionMenu label="เพิ่มเครื่องมือ" icon="plus" placement="above" actions={tools}/>
    <textarea ref={composer} aria-label="ข้อความถึง AI ผู้ช่วย" value={text} maxLength={4000} rows={1} onChange={e=>setText(e.target.value)} placeholder="พิมพ์ข้อความ…" onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit();}}}/>
    <button type="button" className={"owner-chat-icon owner-chat-mic"+(listening?" is-listening":"")} title={speechSupported?"กดพูดแล้วตรวจข้อความก่อนส่ง":"เบราว์เซอร์ไม่รองรับไมค์ ใช้แป้นพิมพ์เสียงได้"} aria-pressed={listening} onClick={toggleSpeech} disabled={busy} aria-label={listening?"หยุดพูด":"พูดเป็นข้อความ"}><AssistantIcon name={listening?"stop":"mic"}/></button>
    <button type="submit" className="owner-chat-icon owner-chat-send" aria-label="ส่งข้อความ" title="ส่งข้อความ" disabled={busy||loadingFiles||listening||(!text.trim()&&!attachments.length)}><AssistantIcon name="send"/></button>
   </div>
   {listening&&<small className="owner-chat-inline-status" role="status">กำลังฟัง… กดหยุดก่อนส่งข้อความ</small>}
   {loadingFiles&&<small className="owner-chat-inline-status" role="status">กำลังอ่านไฟล์…</small>}
   <small className="owner-chat-credit-note">ใช้ AI Credit · ส่งไฟล์เมื่อกดส่งเท่านั้น</small>
  </form>
 </div>;
}
