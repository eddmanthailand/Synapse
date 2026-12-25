"use client";
import {mergeConversationTimeline} from "@/lib/owner-assistant-conversations";
import {describeJobProposalFields,type JobPreviewField} from "@/lib/owner-job-assistant";
import {catalogLinkCommand,catalogSearchCommand,creditHistoryCommand,creditHistorySummary,customerSearchCommand,filterOwnerCustomers} from "@/lib/owner-read-actions";
import {imageCommand,imageProductDraftCommand,type OwnerImagePlan} from "@/lib/owner-image-generation";
import OwnerImagePanel from "@/components/owner-image-panel";
import OwnerVoicePanel,{OwnerVoiceIcon} from "@/components/owner-voice-panel";
import AssistantActionMenu,{AssistantIcon,type AssistantMenuAction} from "@/components/assistant-action-menu";
import {useEffect,useRef,useState,type FormEvent,type ChangeEvent,type ReactNode} from "react";
import {collectOwnerAssistantContext,applyOwnerAssistantDraft} from "@/lib/owner-assistant-bridge";
import {attachmentAccept,prepareOwnerAttachment,type OwnerAttachment} from "@/lib/owner-assistant-files";
import {availabilityCommand,availabilityTime,availabilityFollowup,writeAvailability,type AvailabilityCommand,type AvailabilityMode} from "@/lib/business-availability";
import type {AssistantContext,AssistantChange,AssistantResult} from "@/lib/owner-assistant-context";
import {ownerNavigationCommand} from "@/lib/owner-capabilities";
import {prepareDemoCatalog} from "@/lib/catalog-demo-client";
import {uploadCatalogImage,sampleCatalogColors} from "@/lib/catalog-media-client";
import {defaultPresentation} from "@/lib/catalog-presentation";
import type {Catalog} from "@/lib/business-catalog";
import {prepareBusinessLogo} from "@/lib/business-logo-client";
import {isLogoMime,type PreparedLogo} from "@/lib/business-logo";
import {extractTabularCustomers} from "@/lib/owner-customer-import-file";
import type {ImportRow,CustomerInput} from "@/lib/owner-customers";
import {inspectEvidenceFile,evidenceDownloadHref} from "@/lib/owner-job-evidence";
import type {Proposal} from "@/lib/owner-assistant-actions";
import OwnerVisualAction from "@/components/owner-visual-action";
import {ChatManagerLink} from "@/components/customer-chat/customer-chat-profile";
import {proposalVisualPlan,replyVisualPlan,type VisualPhase,type VisualPlan} from "@/lib/owner-visual-action";
type HistoryMessage={request_id:string;role:"user"|"assistant"|"notice";body:string;file_names:string[];target_path?:string};
type HistoryPage={conversationId:string;messages:HistoryMessage[];hasMore:boolean;nextOffset:number};
const historyMessage=(m:HistoryMessage):ChatMessage=>({id:m.request_id+":"+m.role,role:m.role,text:m.body,files:m.file_names,path:m.target_path});
type ChatMessage={stale?:boolean;visualPhase?:VisualPhase;visualError?:string;id?:string;role:"user"|"assistant"|"notice";path?:string;text:string;files?:string[];context?:AssistantContext;changes?:AssistantChange[];applied?:boolean;availability?:AvailabilityCommand;logo?:{prepared:PreparedLogo;version:string|null};media?:{target:"product"|"material"|"hero";id?:string;version:string|null;files:File[]};demo?:{version:string|null};proposal?:Proposal;customerPreview?:{previewId:string;rows:ImportRow[];indices:number[]};jobProposal?:{title:string;action:Record<string,unknown>;fields?:JobPreviewField[];files?:File[]};jobResolution?:string;line?:{userId:string;channel?:"line"|"web";text:string;requestId:string;label:string}};
/** Non-model visual plans for other confirmed, structured actions. Values are not generated here. */
function auxiliaryPlan(m:ChatMessage):VisualPlan|null{
 const profile="/admin/business-form-preview",catalog="/admin/business-catalog-preview",customers="/admin/customer-chat-preview",jobs="/admin/jobs-preview";
 if(m.jobProposal){const fields=[...(m.jobProposal.fields??describeJobProposalFields(m.jobProposal.action))];if(m.jobProposal.files?.length)fields.push({label:"หลักฐานไฟล์",after:m.jobProposal.files.map(f=>f.name).join(", ")});const id=m.jobProposal.action.id;return {title:m.jobProposal.title,page:"จัดการงาน",path:typeof id==="string"?jobs+"?job_id="+encodeURIComponent(id):jobs,fields,verb:"บันทึก",completionLabel:"ตรวจผลการบันทึกแล้ว"};}
 if(m.availability)return {title:"เปลี่ยนสถานะร้านชั่วคราว",page:"ข้อมูลธุรกิจ",path:profile+"#section-0",fields:[{label:"สถานะ",after:m.availability.mode==="clear"?"กลับเวลาทำการปกติ":m.availability.mode==="closed"?"ปิดชั่วคราว":"เปิดชั่วคราว"},{label:"ถึงเวลา",after:m.availability.mode!=="clear"&&m.availability.until?availabilityTime(m.availability.until):"ไม่กำหนด"}],verb:"บันทึก"};
 if(m.demo)return {title:"โหลดข้อมูลตัวอย่าง",page:"สินค้าและวัตถุดิบ",path:catalog,fields:[{label:"เงื่อนไข",after:"เฉพาะร้านที่ยังไม่มีสินค้าและวัตถุดิบ"}],verb:"บันทึก"};
 if(m.media)return {title:"บันทึกรูป",page:m.media.target==="hero"?"แค็ตตาล็อกสินค้า":"สินค้าและวัตถุดิบ",path:m.media.target==="hero"?"/admin/business-showcase-preview":catalog,fields:m.media.files.map(f=>({label:"ไฟล์ต้นฉบับ",after:f.name})),verb:"บันทึก"};
 if(m.logo)return {title:"เปลี่ยนโลโก้",page:"ข้อมูลธุรกิจ",path:profile,fields:[{label:"ไฟล์ต้นฉบับ",after:m.logo.prepared.original.name},{label:"ขนาด",after:m.logo.prepared.width+" × "+m.logo.prepared.height}],verb:"บันทึก"};
 if(m.customerPreview)return {title:"นำเข้าลูกค้า",page:"ลูกค้าและ Chat",path:customers+"?view=customers",fields:[{label:"รายการที่เลือก",after:m.customerPreview.rows.filter(r=>m.customerPreview!.indices.includes(r.index)).map(r=>r.customer.display_name).join(" · ")||"ยังไม่ได้เลือก"}],verb:"บันทึก"};
 if(m.changes?.length&&m.context)return {title:"เติมร่างในฟอร์ม",page:m.context.title,path:m.context.kind==="profile"?profile:catalog,fields:m.changes.map(c=>({label:c.label,before:c.before,after:c.value})),verb:"เติมร่าง",completionLabel:"เติมร่างแล้ว ยังไม่ได้บันทึก"};
 return null;
}
type Recognition={lang:string;continuous:boolean;interimResults:boolean;start:()=>void;stop:()=>void;abort:()=>void;onresult:((e:{resultIndex:number;results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>})=>void)|null;onend:(()=>void)|null;onerror:((e:{error:string})=>void)|null};
type SpeechWindow=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
export default function OwnerAssistantChat({screen,initialRoom,toolbarStart,utilityActions=[],toolbarStatus,managementScope,onNavigate}:{onNavigate?:(path:string)=>boolean;managementScope?:{target:string;title:string};screen:"profile"|"catalog"|"showcase"|"mobile";initialRoom?:{id:string;label:string}|null;toolbarStart?:ReactNode;utilityActions?:AssistantMenuAction[];toolbarStatus?:ReactNode}){
 const [imagesOpen,setImagesOpen]=useState(false),[imagePrompt,setImagePrompt]=useState(""),[imageFiles,setImageFiles]=useState<File[]>([]),[imageContinue,setImageContinue]=useState(false),[plannedImage,setPlannedImage]=useState<OwnerImagePlan|undefined>(),[imagePreference,setImagePreference]=useState(""),[imageSourceRequest,setImageSourceRequest]=useState<string|undefined>();
 const [voiceOpen,setVoiceOpen]=useState(false);
 const [messages,setMessages]=useState<ChatMessage[]>([]),[text,setText]=useState(""),[attachments,setAttachments]=useState<OwnerAttachment[]>([]),[busy,setBusy]=useState(false),[loadingFiles,setLoadingFiles]=useState(false),[error,setError]=useState(""),[listening,setListening]=useState(false),[speechSupported,setSpeechSupported]=useState(false),[historyIssue,setHistoryIssue]=useState(false),[pendingAvailability,setPendingAvailability]=useState<AvailabilityMode|null>(null);
 useEffect(()=>{const blocked=()=>setError("มีข้อมูลที่ยังไม่ได้บันทึก กรุณาตรวจร่างก่อนเปลี่ยนเมนู");window.addEventListener("owner-assistant-navigation-blocked",blocked);return()=>window.removeEventListener("owner-assistant-navigation-blocked",blocked);},[]);
 const [visualActive,setVisualActive]=useState<number|null>(null);
 const [conversationId,setConversationId]=useState(""),[hasEarlier,setHasEarlier]=useState(false),[archiveMore,setArchiveMore]=useState(true),[historyBusy,setHistoryBusy]=useState(false);
 const currentConversation=useRef(""),historyOffset=useRef(40),archiveOffset=useRef(0),historyRevision=useRef(0),loadingHistory=useRef(false),scrollHistory=useRef(false),expandedHistory=useRef(false);
 function savePendingAvailability(mode:AvailabilityMode|null){
  setPendingAvailability(mode);const id=currentConversation.current;
  if(id){const key="synapse-pending-availability:"+id;if(mode)sessionStorage.setItem(key,mode);else sessionStorage.removeItem(key);}
 }
 const [rooms,setRooms]=useState<{id:string;label:string}[]>([]),[room,setRoom]=useState(""),[roomPicking,setRoomPicking]=useState(false);
 useEffect(()=>{if(initialRoom){setRoom(initialRoom.id);setRooms(r=>r.some(x=>x.id===initialRoom.id)?r:[initialRoom,...r]);setRoomPicking(true);setText("ช่วยร่างข้อความตอบลูกค้าจากประวัติและข้อมูลร้าน");}},[initialRoom]);
 async function loadRooms(){setRoomPicking(true);try{const r=await fetch("/api/admin/line-test-inbox",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error);const ids=[...new Set<string>((d.messages??[]).filter((m:{from:string})=>m.from==="customer").map((m:{line_user_id:string})=>m.line_user_id))].slice(0,30);const lineRooms=await Promise.all(ids.map(async id=>{try{const res=await fetch("/api/admin/line-test-inbox/profile?userId="+encodeURIComponent(id)),p=await res.json();return {id,label:(p.profile?.displayName??"LINE")+" · "+id.slice(-8)}}catch{return {id,label:"LINE · "+id.slice(-8)}}}));let webRooms:{id:string;label:string}[]=[];try{const web=await fetch("/api/admin/web-chat",{cache:"no-store"}),d=await web.json();if(web.ok&&Array.isArray(d.customers))webRooms=d.customers.slice(0,30).map((c:{id:string;display_name:string})=>({id:"web:"+c.id,label:"Web · "+c.display_name}));}catch{}setRooms([...lineRooms,...webRooms]);}catch{setError("โหลดรายชื่อลูกค้าไม่สำเร็จ")}}
 const originals=useRef(new Map<string,File>());
 const speech=useRef<Recognition|null>(null),fileInput=useRef<HTMLInputElement>(null),composer=useRef<HTMLTextAreaElement>(null),bottom=useRef<HTMLDivElement>(null),threadRef=useRef<HTMLDivElement>(null),historyAnchor=useRef<{height:number;top:number}|null>(null),live=useRef(true);
 useEffect(()=>{const pending=sessionStorage.getItem("synapse-assistant-filter-result");if(pending){sessionStorage.removeItem("synapse-assistant-filter-result");setMessages(m=>[...m,{role:"assistant",text:pending}]);}live.current=true;const w=window as SpeechWindow;setSpeechSupported(!!(w.SpeechRecognition||w.webkitSpeechRecognition));return()=>{live.current=false;speech.current?.abort();speech.current=null;};},[]);
 useEffect(()=>{
  let alive=true;
  const load=async()=>{if(loadingHistory.current)return;const revision=historyRevision.current;try{const r=await fetch("/api/admin/owner-assistant-history",{cache:"no-store"});if(!r.ok){if(alive)setHistoryIssue(true);return;}
   const data=await r.json() as HistoryPage;
   if(!alive||revision!==historyRevision.current||!Array.isArray(data.messages)||!data.conversationId)return;
   setHistoryIssue(false);
   const previousId=currentConversation.current,changed=!!previousId&&previousId!==data.conversationId;
   currentConversation.current=data.conversationId;setConversationId(data.conversationId);
   if(!previousId||changed){const pending=sessionStorage.getItem("synapse-pending-availability:"+data.conversationId);setPendingAvailability(pending==="closed"||pending==="open"?pending:null);historyOffset.current=data.nextOffset;archiveOffset.current=0;setHasEarlier(data.hasMore);setArchiveMore(true);expandedHistory.current=false;}else if(!expandedHistory.current){setHasEarlier(data.hasMore);historyOffset.current=data.nextOffset;}
   setMessages(previous=>{
    const prior=changed?[]:previous,fromServer=data.messages.map(m=>{const next=historyMessage(m);return prior.find(p=>p.id===next.id)??next;});
    const merged=mergeConversationTimeline(prior,fromServer);
    const next=expandedHistory.current?merged:merged.slice(-40);
    return next.length===previous.length&&next.every((m,i)=>m===previous[i])?previous:next;
   });
  }catch{if(alive)setHistoryIssue(true);}};
  void load();const timer=window.setInterval(load,25000);window.addEventListener("focus",load);
  return()=>{alive=false;window.clearInterval(timer);window.removeEventListener("focus",load);};
 },[]);
 useEffect(()=>{if(scrollHistory.current){scrollHistory.current=false;const el=threadRef.current,anchor=historyAnchor.current;historyAnchor.current=null;if(el&&anchor)el.scrollTop=anchor.top+el.scrollHeight-anchor.height;return;}bottom.current?.scrollIntoView({block:"nearest"});},[messages,busy]);
 async function loadEarlier(archive=false){if(loadingHistory.current||busy||!conversationId)return;loadingHistory.current=true;setHistoryBusy(true);setError("");
  try{const offset=archive?archiveOffset.current:historyOffset.current;
   const r=await fetch("/api/admin/owner-assistant-history?offset="+offset+(archive?"&archive=1":""),{cache:"no-store"}),data=await r.json() as HistoryPage&{error?:string};
   if(!r.ok||data.conversationId!==currentConversation.current)throw Error(data.error||"บทสนทนาเปลี่ยนแล้ว");
   if(archive){archiveOffset.current=data.nextOffset;setArchiveMore(data.hasMore);}else{historyOffset.current=data.nextOffset;setHasEarlier(data.hasMore);}
   expandedHistory.current=true;scrollHistory.current=true;if(threadRef.current)historyAnchor.current={height:threadRef.current.scrollHeight,top:threadRef.current.scrollTop};setMessages(previous=>{const ids=new Set(previous.map(p=>p.id));return [...data.messages.map(historyMessage).filter(m=>!ids.has(m.id)),...previous];});
  }catch(e){setError(e instanceof Error?e.message:"โหลดประวัติเก่าไม่ได้");}finally{loadingHistory.current=false;setHistoryBusy(false);}
 }
 async function newConversation(){if(loadingHistory.current||busy)return;loadingHistory.current=true;historyRevision.current++;setHistoryBusy(true);setError("");
  try{const r=await fetch("/api/admin/owner-assistant-history",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"new"})}),data=await r.json();
   if(!r.ok||typeof data.conversationId!=="string")throw Error(data.error||"เริ่มบทสนทนาใหม่ไม่ได้");
   currentConversation.current=data.conversationId;setConversationId(data.conversationId);historyOffset.current=40;archiveOffset.current=0;setHasEarlier(false);setArchiveMore(true);expandedHistory.current=false;setMessages([]);setRoom("");setRoomPicking(false);savePendingAvailability(null);setText("");setAttachments([]);originals.current.clear();
  }catch(e){setError(e instanceof Error?e.message:"เริ่มบทสนทนาใหม่ไม่ได้");}finally{loadingHistory.current=false;setHistoryBusy(false);}
 }
 async function selectFiles(e:ChangeEvent<HTMLInputElement>){
  const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value="";await addFiles(files);}
 async function addFiles(files:File[]){if(busy||loadingFiles)return;
  let jobSelected=false;window.dispatchEvent(new CustomEvent("synapse-owner-job-context",{detail:{accept:(j:{id?:string}|null)=>{jobSelected=!!j?.id}}}));
  const evidenceMode=jobSelected&&(/แนบ|หลักฐาน|สลิป/.test(text)||attachments.length+files.length>1||files.some(f=>f.size>5*1024*1024));
  if(new Set([...attachments.map(a=>a.name),...files.map(f=>f.name)]).size!==attachments.length+files.length){setError("ชื่อไฟล์ซ้ำ กรุณาเปลี่ยนชื่อเพื่อระบุหลักฐานให้ตรง");return;}
  if(attachments.length+files.length>(evidenceMode?5:3)){setError(evidenceMode?"แนบหลักฐานได้สูงสุด 5 ไฟล์":"แนบได้สูงสุด 3 ไฟล์");return;}
  setLoadingFiles(true);setError("");
  try{const prepared:OwnerAttachment[]=[];if(evidenceMode){const existing=attachments.map(a=>originals.current.get(a.name)).filter((f):f is File=>!!f);if([...existing,...files].reduce((n,f)=>n+f.size,0)>20_000_000)throw Error("หลักฐานรวมไม่เกิน 20 MB");for(const f of files){await inspectEvidenceFile(f);originals.current.set(f.name,f);prepared.push({kind:"text",name:f.name,text:"ไฟล์หลักฐานต้นฉบับสำหรับบันทึกงาน (ยังไม่ได้อ่านข้อความในไฟล์)"});}setAttachments(a=>[...a,...prepared]);return;}
  for(const f of files){if(isLogoMime(f.type)){if(f.type==="image/svg+xml"){await prepareBusinessLogo(f);prepared.push({kind:"text",name:f.name,text:"ไฟล์ SVG แนบสำหรับเปลี่ยนโลโก้เท่านั้น"});}else prepared.push(await prepareOwnerAttachment(f));originals.current.set(f.name,f);}else {prepared.push(await prepareOwnerAttachment(f));originals.current.set(f.name,f);}}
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
  e.preventDefault();setVisualActive(null);setPlannedImage(undefined);setImagePreference("");setImageSourceRequest(undefined);if(busy||loadingFiles||listening||(!text.trim()&&!attachments.length))return;
  if(!attachments.length&&/^(?:ช่วย)?\s*(?:ดาวน์โหลด|เปิด)\s*(?:ภาพ|รูป)ล่าสุด(?:ให้หน่อย|หน่อย|ค่ะ|ครับ)?$/.test(text.trim())){
   setBusy(true);try{const r=await fetch("/api/admin/owner-image-generation",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error);const latest=d.history?.find((x:{result_ready:boolean})=>x.result_ready);if(!latest)throw Error("ยังไม่มีภาพที่สร้างสำเร็จ");setMessages(m=>[...m,{role:"user",text:text.trim()},{role:"assistant",text:"ภาพล่าสุดพร้อมดาวน์โหลดค่ะ",path:"/api/admin/owner-image-generation?id="+encodeURIComponent(latest.request_id)+"&download=1"}]);setText("");}catch(e){setError(e instanceof Error?e.message:"โหลดรูปไม่ได้");}finally{setBusy(false);}return;
  }
  const newFromLatest=!attachments.length&&/^(?:ช่วย\s*)?(?:สร้าง|เพิ่ม)สินค้าใหม่จาก(?:ภาพ|รูป)ล่าสุด/.test(text.trim())?imageProductDraftCommand(text):null;
  if(newFromLatest){setImagePrompt(text.trim());setImageFiles([]);setImageContinue(false);setImagesOpen(true);setText("");return;}
  const generatedTarget=!attachments.length?text.trim().match(/^(?:ช่วย)?\s*(?:เพิ่ม|บันทึก)\s*(?:ภาพ|รูป)ล่าสุด(?:ที่สร้าง)?\s*(?:ใน|ให้)สินค้า\s+(.+)$/):null;
  if(generatedTarget){setImagePrompt("เพิ่มภาพล่าสุดในสินค้า "+generatedTarget[1].trim());setImageFiles([]);setImageContinue(false);setImagesOpen(true);setText("");return;}
  const imageIntent=room||roomPicking||attachments.length&&/(?:เพิ่ม|แนบ|ใส่|อัปโหลด|ใช้|เปลี่ยน).*(?:รูปสินค้า|ภาพสินค้า|รูปวัตถุดิบ|ภาพวัตถุดิบ|ภาพหลัก|ภาพปกแค็ตตาล็อก)/.test(text)?null:imageCommand(text);
  if(imageIntent&&attachments.every(a=>a.kind==="image")){
   const refs=attachments.map(a=>originals.current.get(a.name)).filter((f):f is File=>!!f);
   if(refs.length!==attachments.length){setError("กรุณาแนบต้นฉบับรูปอีกครั้ง");return;}
   setImagePrompt(text);setImageFiles(refs);setImageContinue(imageIntent==="edit");setImagesOpen(true);setText("");setAttachments([]);return;
  }
  if(attachments.length===1&&/(?:อ่าน|ดึง|สกัด|ดู|ตรวจ)สี(?:จาก)?(?:รูป|ภาพ)/.test(text)){
   const file=originals.current.get(attachments[0].name);if(!file){setError("กรุณาแนบรูปต้นฉบับ");return;}setBusy(true);try{const colors=await sampleCatalogColors(file);setMessages(m=>[...m,{role:"user",text:text.trim(),files:[file.name]},{role:"assistant",text:"สีโดยประมาณจากภาพ: "+colors.join(", ")+"\nแสงและจอมีผล ยังไม่ใช่สีวัตถุดิบจริง กรุณาระบุชื่อและรหัสสีที่ต้องการบันทึก ขอให้ AI ช่วยเสนอรายการได้ค่ะ"}]);setText("");setAttachments([]);}catch(e){setError(e instanceof Error?e.message:"อ่านสีไม่ได้")}finally{setBusy(false)}return;
  }
  // A request to use the attached original in a real catalog item is distinct
  // from generating a new image. Lock the exact selected item and its version.
  if(attachments.length&&/(?:เพิ่ม|แนบ|ใส่|อัปโหลด|ใช้|เปลี่ยน).*(?:รูปสินค้า|ภาพสินค้า|รูปวัตถุดิบ|ภาพวัตถุดิบ|ภาพหลัก|ภาพปกแค็ตตาล็อก)/.test(text)){
   const selected=screen==="mobile"?null:collectOwnerAssistantContext(screen),hero=/ภาพหลัก|ภาพปกแค็ตตาล็อก/.test(text);
   const named=text.match(/(?:รูปสินค้า|ภาพสินค้า|รูปวัตถุดิบ|ภาพวัตถุดิบ)\s*[:：]?\s+(.+?)(?:ให้หน่อย|หน่อย|ค่ะ|ครับ)?$/);const inferred=/รูปวัตถุดิบ|ภาพวัตถุดิบ/.test(text)?"material":"product";const target=hero?"hero":selected?.kind==="product"||selected?.kind==="material"?selected.kind:named?inferred:null;
   const refs=attachments.map(a=>originals.current.get(a.name));
   if(!target||refs.some(f=>!f||!isLogoMime(f.type))){setError("เปิดสินค้าหรือวัตถุดิบที่ต้องการ หรือระบุภาพหลักแค็ตตาล็อก พร้อมแนบไฟล์รูปต้นฉบับ");return;}
   setBusy(true);setError("");try{const r=await fetch("/api/admin/business-catalog?template=make-to-order",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error);
    const options: {id:string;name:string;code:string;images?:unknown[]}[]=target==="hero"?[]:target==="product"?d.data.products:d.data.materials;const q=named?.[1].trim().toLowerCase();const matches=q?options.filter(x=>[x.name,x.code].some(v=>v?.toLowerCase()===q)):[];const item=target==="hero"?null:q?matches.length===1?matches[0]:null:options.find(x=>x.id===selected?.target);
    if(target==="hero"&&refs.length!==1||target!=="hero"&&(!item||(item.images?.length??0)+refs.length>3))throw Error("ตรวจรายการหรือจำนวนรูป (สินค้า/วัตถุดิบสูงสุด 3 รูป, ภาพหลัก 1 รูป)");
    setMessages(m=>[...m,{role:"user",text:text.trim(),files:refs.map(f=>f!.name)},{role:"assistant",text:"กรุณายืนยันเพิ่มรูปต้นฉบับให้ "+(item?.name??"ภาพหลักแค็ตตาล็อก"),media:{target,id:item?.id,version:d.updatedAt??null,files:refs as File[]}}]);setText("");setAttachments([]);
   }catch(e){setError(e instanceof Error?e.message:"ตรวจรูปไม่ได้");}finally{setBusy(false);}return;
  }
  if(attachments.length===1&&/(?:เปลี่ยน|อัปเดต|ใช้|ตั้ง|ใส่|แก้).*โลโก้|โลโก้.*(?:ใหม่|นี้)/i.test(text)){const file=originals.current.get(attachments[0].name);if(!file){setError("กรุณาแนบโลโก้ต้นฉบับ");return;}setBusy(true);setError("");try{const [prepared,r]=await Promise.all([prepareBusinessLogo(file),fetch("/api/admin/business-sandbox?template=make-to-order",{cache:"no-store"})]);const data=await r.json();if(!r.ok)throw Error(data.error);setMessages(m=>[...m,{role:"user",text:text.trim(),files:[file.name]},{role:"assistant",text:"พร้อมเปลี่ยนโลโก้เป็นไฟล์ "+file.name+" กรุณายืนยันค่ะ",logo:{prepared,version:data.updatedAt??null}}]);setText("");setAttachments([]);originals.current.clear();}catch(e){setError(e instanceof Error?e.message:"เตรียมโลโก้ไม่ได้")}finally{setBusy(false)}return;}
  if(attachments.length&&/นำเข้า|เพิ่มลูกค้า|รายชื่อลูกค้า|บันทึกลูกค้า/.test(text)&&attachments.every(a=>a.kind==="text"&&/\.(xlsx|csv|tsv)$/i.test(a.name))){let rows:Record<string,string>[]|null=null;try{rows=attachments.flatMap(a=>a.kind==="text"?extractTabularCustomers(a.name,a.text):[])}catch{}if(rows){if(!currentConversation.current||loadingHistory.current){setError("กำลังโหลดบทสนทนา กรุณารอสักครู่");return;}setBusy(true);setError("");const requestId=crypto.randomUUID(),fileNames=attachments.map(a=>a.name);try{const r=await fetch("/api/admin/owner-customers/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"preview",rows,assistantTurn:{requestId,conversationId:currentConversation.current,message:text.trim(),fileNames}})}),d=await r.json();if(!r.ok)throw Error(d.error||"ตรวจลูกค้าไม่สำเร็จ");if(d.historySaved===false)setError("ตรวจลูกค้าแล้ว แต่ยังซิงก์ประวัติไม่สำเร็จ");setMessages(m=>[...m,{id:requestId+":user",role:"user",text:text.trim(),files:fileNames},{id:requestId+":assistant",role:"assistant",text:d.reply??"ตรวจรายชื่อแล้ว กรุณาเลือกรายการใหม่ที่ต้องการเพิ่มค่ะ",customerPreview:{previewId:d.previewId,rows:d.rows,indices:d.rows.filter((r:ImportRow)=>r.status==="new").map((r:ImportRow)=>r.index)}}]);setText("");setAttachments([]);}catch(e){setError(e instanceof Error?e.message:"นำเข้าไม่สำเร็จ")}finally{setBusy(false)}return;}}
  const catalogSearch=attachments.length?null:catalogSearchCommand(text);
  if(catalogSearch){setBusy(true);try{const r=await fetch("/api/admin/business-catalog?template=make-to-order",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error);const items=(d.data[catalogSearch.view]??[]) as {id:string;name:string;code:string}[];const q=catalogSearch.query.toLowerCase(),matches=items.filter(x=>[x.name,x.code].some(v=>v?.toLowerCase().includes(q)));const exact=matches.filter(x=>[x.name,x.code].some(v=>v?.toLowerCase()===q));const one=exact.length===1?exact[0]:matches.length===1?matches[0]:undefined;const params=new URLSearchParams({view:catalogSearch.view,q:catalogSearch.query});if(catalogSearch.open&&one&&catalogSearch.view==="products")params.set("product",one.id);if(catalogSearch.open&&one&&catalogSearch.view==="materials")params.set("material",one.id);setMessages(m=>[...m,{role:"user",text:text.trim()},{role:"assistant",text:"พบ "+matches.length+" รายการ\n"+matches.slice(0,12).map(x=>[x.name,x.code].filter(Boolean).join(" · ")).join("\n"),path:"/admin/business-catalog-preview?"+params.toString()}]);setText("");}catch(e){setError(e instanceof Error?e.message:"ค้นหาไม่สำเร็จ");}finally{setBusy(false);}return;}
  const search=attachments.length?null:customerSearchCommand(text);
  if(!attachments.length&&(search||creditHistoryCommand(text)||catalogLinkCommand(text))){
   setBusy(true);setError("");try{let reply="",path:string|undefined;
    if(search){const r=await fetch("/api/admin/owner-customers",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error);const rows=filterOwnerCustomers(d.customers,search);reply="พบ "+rows.length+" รายการ"+(rows.length?"\n"+rows.slice(0,10).map(x=>[x.display_name,x.company].filter(Boolean).join(" · ")).join("\n"):"");path="/admin/customer-chat-preview?view=customers&q="+encodeURIComponent(search);}
    else if(creditHistoryCommand(text)){const r=await fetch("/api/admin/ai-credit-test",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error);reply=creditHistorySummary(d);path="/admin/ai-credit-preview?tab=usage";}
    else {const r=await fetch("/api/admin/catalog-publication",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error);if(!d.published||!d.url)reply="ร้านยังไม่ได้เผยแพร่แค็ตตาล็อกค่ะ";else {reply="ลิงก์ลูกค้า: "+d.url;if(/คัดลอก/.test(text)){try{await navigator.clipboard.writeText(d.url);reply="คัดลอกลิงก์ลูกค้าแล้วค่ะ \n"+d.url;}catch{reply+="\nเบราว์เซอร์ยังไม่อนุญาตให้คัดลอก";}}}}
    setMessages(m=>[...m,{role:"user",text:text.trim()},{role:"assistant",text:reply,path}]);setText("");
   }catch(e){setError(e instanceof Error?e.message:"อ่านข้อมูลไม่สำเร็จ");}finally{setBusy(false);}return;
  }
  if(!attachments.length&&/^(?:ช่วย)?\s*(?:ดู|เปิด|โหลด|ดาวน์โหลด)(?:ประวัติแชต|หลักฐาน)(?:ของ)?งานนี้(?:ให้หน่อย|หน่อย|ค่ะ|ครับ)?$/.test(text.trim())){
   let jobId:string|undefined;window.dispatchEvent(new CustomEvent("synapse-owner-job-context",{detail:{accept:(j:{id?:string}|null)=>{jobId=j?.id}}}));
   if(!jobId){setError("กรุณาเลือกงานที่ต้องการก่อน");return;}
   setBusy(true);try{
    if(/ประวัติแชต/.test(text)){const r=await fetch("/api/admin/owner-jobs/chat?job="+encodeURIComponent(jobId),{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error);const list=Array.isArray(d.messages)?d.messages:[];setMessages(m=>[...m,{role:"user",text:text.trim()},{role:"assistant",text:"ประวัติแชตที่โหลดได้ "+list.length+" ข้อความ · แสดง 10 ข้อความล่าสุดจากงานนี้\n"+list.slice(-10).map((x:{channel:string;body:string;author:string})=>x.channel+" · "+x.author+": "+String(x.body??"").slice(0,300)).join("\n"),path:"/admin/jobs-preview?job_id="+encodeURIComponent(jobId!)}]);}
    else {const r=await fetch("/api/admin/owner-jobs?job_id="+encodeURIComponent(jobId),{cache:"no-store"}),d=await r.json();if(!r.ok||d.jobs?.length!==1)throw Error("ไม่พบงาน");const j=d.jobs[0] as import("@/lib/owner-jobs").Job,links=[...j.events,...j.payments].flatMap(x=>x.evidence).filter(x=>"file" in x);setMessages(m=>[...m,{role:"user",text:text.trim()},{role:"assistant",text:"พบหลักฐานไฟล์ "+links.length+" รายการ"},...links.flatMap(x=>"file" in x?[{role:"assistant" as const,text:x.file.name,path:evidenceDownloadHref(j.id,x.file.id)}]:[])]);}
    setText("");
   }catch(e){setError(e instanceof Error?e.message:"โหลดข้อมูลไม่ได้");}finally{setBusy(false);}return;
  }
  if(!attachments.length){
   const q=text.trim().replace(/^(?:ช่วย|กรุณา)\s*/,"").replace(/\s*(?:ให้หน่อย|หน่อย|ค่ะ|ครับ|นะคะ)$/,"").trim();
   const sound=q.match(/^(เปิด|ปิด)เสียงแจ้งเตือน(?:ลูกค้า)?$/);
   if(sound){const enabled=sound[1]==="เปิด";try{localStorage.setItem("synapse-chat-chime-enabled",enabled?"1":"0");window.dispatchEvent(new CustomEvent("synapse-chat-sound",{detail:{enabled,accept:()=>{}}}));setMessages(m=>[...m,{role:"user",text:text.trim()},{role:"assistant",text:(enabled?"เปิด":"ปิด")+"เสียงแจ้งเตือนสำหรับเบราว์เซอร์นี้แล้วค่ะ"+(enabled?" หากเบราว์เซอร์ยังไม่อนุญาตเสียง ให้แตะหน้าจออีกครั้ง":"")}]);setText("");}catch{setError("บันทึกการตั้งค่าอุปกรณ์ไม่ได้");}return;}
   if(q==="เริ่มบทสนทนาใหม่"){setText("");await newConversation();return;}
   if(q==="โหลดข้อความก่อนหน้า"||q==="ดูบทสนทนาเดิม"){setText("");await loadEarlier(q==="ดูบทสนทนาเดิม");return;}
   if(q==="เลือกลูกค้า"){setText("");await loadRooms();return;}
   if(q==="ยกเลิกเลือกลูกค้า"){setRoom("");setRoomPicking(false);setText("");return;}
   if(q==="ดูประวัติภาพ"||q==="เปิดประวัติการสร้างภาพ"){setImagePrompt("");setImageFiles([]);setImageContinue(false);setImagesOpen(true);setText("");return;}
   const utility=utilityActions.find(a=>a.label===q&&!a.disabled);
   if(utility){utility.onSelect();setText("");return;}
  }
  if(!attachments.length&&/^(?:ช่วย)?\s*(?:โหลด|นำเข้า|เพิ่ม)ข้อมูลตัวอย่าง(?:สินค้า|แค็?ต{1,2}าล็อก)?(?:ให้หน่อย|หน่อย|ค่ะ|ครับ)?$/.test(text.trim())){
   setBusy(true);try{const r=await fetch("/api/admin/business-catalog?template=make-to-order",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error);if(d.data.products.length||d.data.materials.length)throw Error("ร้านมีข้อมูลแล้ว ไม่โหลดตัวอย่างทับข้อมูลเดิม");setMessages(m=>[...m,{role:"user",text:text.trim()},{role:"assistant",text:"พร้อมเพิ่มข้อมูลและรูปตัวอย่างถุงดี สตูดิโอในแค็ตตาล็อกว่าง ใช้พื้นที่จัดเก็บ กรุณายืนยัน (ไม่เผยแพร่)",demo:{version:d.updatedAt??null}}]);setText("");}catch(e){setError(e instanceof Error?e.message:"ตรวจข้อมูลตัวอย่างไม่ได้")}finally{setBusy(false);}return;
  }
  const mapQuery=attachments.length?null:text.trim().match(/^(?:ช่วย)?\s*(?:ค้นหา|ปักหมุด)\s*(?:ตำแหน่ง(?:ร้าน|ธุรกิจ)?|สถานที่|แผนที่)\s*[:：]\s*(.+)$/);
  if(mapQuery&&mapQuery[1].trim().length<=200){sessionStorage.setItem("synapse-map-query",mapQuery[1].trim());if(!onNavigate?.("/admin/business-form-preview?map=1"))location.assign("/admin/business-form-preview?map=1");return;}
  const nav=attachments.length?null:ownerNavigationCommand(text);if(nav){if(onNavigate?.(nav.path)){setMessages(m=>[...m,{role:"user",text:text.trim()},{role:"assistant",text:"เปิด "+nav.label+" แล้วค่ะ"}]);setText("");return;}sessionStorage.setItem("synapse-keep-assistant","1");location.assign(nav.path);return;}
  if(!attachments.length&&/(?:เครดิต|credit).*(?:คงเหลือ|เหลือ|ยอด)|(?:ยอด|เหลือ).*เครดิต/i.test(text)){setBusy(true);setError("");try{const r=await fetch("/api/admin/ai-credit-test",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error||"อ่านเครดิตไม่ได้");const value=Math.max(0,Number(d.summary.balance_microthb)-Number(d.summary.held_microthb))/1_000_000;setMessages(m=>[...m,{role:"user",text:text.trim()},{role:"assistant",text:"เครดิตพร้อมใช้ "+value.toLocaleString("th-TH",{minimumFractionDigits:2,maximumFractionDigits:6})+" บาท (บัญชีทดสอบ)",path:"/admin/ai-credit-preview"}]);setText("");}catch(e){setError(e instanceof Error?e.message:"อ่านเครดิตไม่ได้")}finally{setBusy(false)}return;}
  if(!attachments.length&&/พื้นที่.*(?:เหลือ|คงเหลือ)|(?:เหลือ|คงเหลือ).*พื้นที่/.test(text)){setBusy(true);setError("");try{const r=await fetch("/api/admin/owner-storage",{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error||"อ่านพื้นที่ไม่ได้");setMessages(m=>[...m,{role:"user",text:text.trim()},{role:"assistant",text:"พื้นที่จัดเก็บคงเหลือ "+d.remaining+"%"}]);setText("");}catch(e){setError(e instanceof Error?e.message:"อ่านพื้นที่ไม่ได้")}finally{setBusy(false)}return;}
  const direct=attachments.length?null:availabilityCommand(text);
  const pendingMode=pendingAvailability??(messages.at(-1)?.role==="assistant"&&/^จะกลับมากี่โมงคะ/.test(messages.at(-1)?.text??"")?"closed":null);
  const inferred=pendingMode&&!attachments.length&&!direct?availabilityFollowup(text,pendingMode):null;
  const command=direct??inferred;
  if(command){
    const prompt=text.trim();setText("");setError("");
    if(command==="cancel"){savePendingAvailability(null);setMessages(m=>[...m,{role:"user",text:prompt},{role:"assistant",text:"ยกเลิกคำขอแล้วค่ะ ยังไม่ได้เปลี่ยนสถานะร้าน"}]);return;}
    if(command==="needs_time"){const mode=direct?(/เปิดร้านชั่วคราว/.test(prompt)?"open":"closed"):(pendingMode??"closed");savePendingAvailability(mode);setMessages(m=>[...m,{role:"user",text:prompt},{role:"assistant",text:mode==="closed"?(direct?"จะกลับมากี่โมงคะ? หากยังไม่แน่ใจ พิมพ์ว่า ยังไม่กำหนดเวลากลับ ได้เลย":"กรุณาระบุเวลาที่จะกลับ เช่น 20:00 หรือพิมพ์ว่า ยังไม่กำหนดเวลากลับ หากไม่ทราบค่ะ (หรือพิมพ์ ยกเลิก)"): "ต้องการเปิดชั่วคราวถึงกี่โมงคะ? เช่น 21:00 หรือพิมพ์ ยกเลิก"}]);return;}
    savePendingAvailability(null);
    const label=command.mode==="clear"?"กลับไปใช้เวลาทำการปกติ":(command.mode==="closed"?"ไม่สะดวกพบลูกค้าชั่วคราว":"เปิดชั่วคราว")+(command.until?" ถึง "+availabilityTime(command.until):" จนกว่าจะเปิดเอง (ยังไม่ทราบเวลากลับ)");
    setMessages(m=>[...m,{role:"user",text:prompt},{role:"assistant",text:"ขอทวนสถานะ: "+label+" (ไม่แก้ตารางประจำสัปดาห์) กรุณากดยืนยันค่ะ",availability:command}]);return;
  }
  const context:AssistantContext=(screen==="mobile"?null:collectOwnerAssistantContext(screen))??{kind:"management",target:managementScope?.target??"mobile",title:managementScope?.title??"บริหารร้าน",fields:[]};
  if(!context){setError("ยังไม่มีฟอร์มพร้อมให้ AI ตรวจ กรุณาเปิดหน้าข้อมูลธุรกิจหรือสินค้า");return;}
  setError("");setBusy(true);
  let selectedJob:string|undefined;window.dispatchEvent(new CustomEvent("synapse-owner-job-context",{detail:{accept:(j:{id?:string}|null)=>{selectedJob=j?.id}}}));
  if(!currentConversation.current||loadingHistory.current){setBusy(false);setError("กำลังโหลดบทสนทนา กรุณารอสักครู่");return;}
  let selectedRoom=room;window.dispatchEvent(new CustomEvent("synapse-owner-room-context",{detail:{accept:(id:string)=>{if(!selectedRoom)selectedRoom=id}}}));
  const requestId=crypto.randomUUID(),prompt=text.trim(),files=[...attachments],jobEvidenceFiles=files.map(a=>originals.current.get(a.name)).filter((f):f is File=>!!f),message:ChatMessage={id:requestId+":user",role:"user",text:prompt||"ช่วยอ่านไฟล์แนบ",files:files.map(f=>f.name)};
  setMessages(m=>[...m,message]);setText("");setAttachments([]);
  const evidenceOnly=files.some(f=>f.kind==="text"&&f.text.startsWith("ไฟล์หลักฐานต้นฉบับสำหรับบันทึกงาน"));
  if(evidenceOnly&&(!selectedJob||!/แนบ|หลักฐาน|สลิป|ไฟล์/.test(prompt))){setError("ระบุคำสั่งบันทึกหลักฐานในงานที่เลือกก่อน ไฟล์หลักฐานยังไม่ได้อ่าน");setText(prompt);setAttachments(files);setBusy(false);return;}
  const modelFiles=evidenceOnly?[{kind:"text",name:"รายการหลักฐานต้นฉบับ",text:files.map(f=>f.name).join("\n")+"\nยังไม่ได้อ่านเนื้อหาไฟล์ ห้ามเดายอดเงินหรือผลตรวจสลิป"}]:files;
  try{const res=await fetch("/api/admin/owner-assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestId,conversationId:currentConversation.current,context,message:prompt,attachments:modelFiles,chatRoom:selectedRoom||undefined,selectedJob})});
   const result=await res.json().catch(()=>{throw Error("ระบบยังตอบกลับไม่สมบูรณ์ กรุณาตรวจประวัติและเครดิตก่อนส่งคำถามเดิมอีกครั้ง")}) as AssistantResult&{error?:string;historySaved?:boolean;targetPath?:string;proposal?:Proposal;line?:{userId:string;channel?:"line"|"web";text:string;customerName?:string};customerRows?:CustomerInput[];jobResult?:{query:string;summary:unknown};jobProposal?:{title:string;action:Record<string,unknown>;fields?:JobPreviewField[]};imagePlan?:OwnerImagePlan};if(!res.ok||!result.reply)throw Error(result.error||"AI ตอบไม่สำเร็จ");
   let customerPreview:ChatMessage["customerPreview"];if(result.customerRows?.length){const preview=await fetch("/api/admin/owner-customers/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"preview",rows:result.customerRows})});const data=await preview.json();if(!preview.ok)throw Error(data.error||"ตรวจลูกค้าซ้ำไม่สำเร็จ");customerPreview={previewId:data.previewId,rows:data.rows,indices:data.rows.filter((r:ImportRow)=>r.status==="new").map((r:ImportRow)=>r.index)};}
   if(result.jobResult?.query&&!onNavigate){sessionStorage.setItem("synapse-assistant-filter-result",result.reply);sessionStorage.setItem("synapse-keep-assistant","1");location.assign("/admin/jobs-preview?"+result.jobResult.query);return;}
   if(result.jobProposal?.action.action==="set_job_photo"&&result.jobProposal.action.source==="upload"&&(files.length!==1||jobEvidenceFiles.length!==1||!["image/jpeg","image/png","image/webp"].includes(jobEvidenceFiles[0].type))){result.jobProposal=undefined;result.reply+="\nกรุณาแนบรูป JPG, PNG หรือ WebP เพียงหนึ่งรูปเพื่อบันทึกในงาน";}
   if(result.jobProposal&&(result.jobProposal.action.action==="add_event"||result.jobProposal.action.action==="add_payment")&&/แนบ|หลักฐาน|สลิป|ไฟล์/.test(prompt)&&jobEvidenceFiles.length!==files.length){result.jobProposal=undefined;result.reply+="\nยังไม่พบไฟล์ต้นฉบับครบ กรุณาแนบหลักฐานใหม่ก่อนบันทึก";}
   if(live.current){if(result.imagePlan){setImageSourceRequest(requestId);setPlannedImage(result.imagePlan);setImagePreference(prompt);setImagePrompt(result.imagePlan.prompt);setImageFiles(result.imagePlan.mode==="use_latest"?[]:jobEvidenceFiles.filter(f=>f.type.startsWith("image/")));setImageContinue(result.imagePlan.mode==="edit");setImagesOpen(true);}setMessages(m=>[...m.filter(x=>x.id!==requestId+":assistant"),{id:requestId+":assistant",role:"assistant",text:result.reply,path:result.targetPath??(result.jobResult?.query?"/admin/jobs-preview?"+result.jobResult.query:undefined),changes:result.changes,context,proposal:result.proposal,customerPreview,jobProposal:result.jobProposal?{...result.jobProposal,...(result.jobProposal.action.action==="set_job_photo"&&result.jobProposal.action.source==="upload"?{files:jobEvidenceFiles}:{}),...((result.jobProposal.action.action==="add_event"||result.jobProposal.action.action==="add_payment")&&/แนบ|หลักฐาน|สลิป|ไฟล์/.test(prompt)&&jobEvidenceFiles.length===files.length?{files:jobEvidenceFiles}:{})}:undefined,line:result.line?{...result.line,requestId,label:rooms.find(x=>x.id===(result.line?.channel==="web"?"web:":"")+result.line?.userId)?.label??((result.line.channel==="web"?"Web · ":"LINE · ")+(result.line.customerName??result.line.userId.slice(-8)))}:undefined}]);if(result.historySaved===false)setError("ตอบแล้ว แต่ยังซิงก์ประวัติไม่สำเร็จ");else if(window.matchMedia("(min-width:1024px) and (orientation:landscape)").matches){
 const target=result.targetPath??(result.jobResult?.query?"/admin/jobs-preview?"+result.jobResult.query:undefined)??(result.proposal?proposalVisualPlan(result.proposal).path:result.line?replyVisualPlan({...result.line,label:"ลูกค้า"}).path:undefined);
 if(target){const url=new URL(target,location.origin);if(url.pathname!==location.pathname||url.search!==location.search||url.hash!==location.hash){if(!onNavigate?.(target)&&(result.targetPath||result.jobResult?.query)){sessionStorage.setItem("synapse-keep-assistant","1");location.assign(target);}}}
}}
  }catch(e){if(live.current){setError(e instanceof Error?e.message:"เชื่อม AI ไม่สำเร็จ");setMessages(old=>old.filter(x=>x.id!==requestId+":user"));setText(prompt);setAttachments(files);}}finally{if(live.current)setBusy(false);}
 }
 async function applyAvailability(index:number){
  const target=messages[index],cmd=target?.availability;if(!cmd||busy)return;
  setVisualActive(index);setBusy(true);setError("");
  try{await writeAvailability(cmd);window.dispatchEvent(new Event("owner-availability-changed"));setMessages(m=>m.map(x=>x===target?{...x,applied:true}:x));}
  catch(e){setError(e instanceof Error?e.message:"เปลี่ยนสถานะไม่สำเร็จ");}
  finally{setBusy(false);}
 }
 async function confirmDemo(i:number){const m=messages[i],p=m.demo;if(!p||m.applied||busy)return;setVisualActive(i);setBusy(true);setError("");try{const url="/api/admin/business-catalog?template=make-to-order",r=await fetch(url,{cache:"no-store"}),old=await r.json();if(!r.ok||old.updatedAt!==p.version||old.data.products.length||old.data.materials.length)throw Error("ข้อมูลเปลี่ยนแล้ว ไม่โหลดตัวอย่างทับร้าน");const demo=await prepareDemoCatalog();const response=await fetch(url,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({...demo,expectedUpdatedAt:p.version})}),d=await response.json();if(!response.ok||!d.ok)throw Error(d.error??"บันทึกตัวอย่างไม่สำเร็จ");setMessages(old=>old.map(x=>x===m?{...x,applied:true}:x));window.dispatchEvent(new Event("owner-data-changed"));}catch(e){setError(e instanceof Error?e.message:"บันทึกตัวอย่างไม่ได้")}finally{setBusy(false)}}
 async function confirmMedia(i:number){const m=messages[i],p=m.media;if(!p||m.applied||busy)return;setVisualActive(i);setBusy(true);setError("");try{
  const url="/api/admin/business-catalog?template=make-to-order",r=await fetch(url,{cache:"no-store"}),d=await r.json();
  if(!r.ok||d.updatedAt!==p.version)throw Error("ข้อมูลเปลี่ยนแล้ว กรุณาตรวจรายการใหม่");
  const catalog=d.data as Catalog,item=p.target==="hero"?null:(p.target==="product"?catalog.products:catalog.materials).find(x=>x.id===p.id);
  if(p.target!=="hero"&&(!item||(item.images?.length??0)+p.files.length>3))throw Error("ไม่พบรายการหรือรูปเต็ม");
  const assets=[];for(const file of p.files)assets.push(await uploadCatalogImage(file));
  let data:unknown,method:string;
  if(p.target==="hero"){method="PATCH";let settings=catalog.presentation;if(!settings){const pr=await fetch("/api/admin/business-sandbox?template=make-to-order",{cache:"no-store"}),pd=await pr.json();if(!pr.ok)throw Error(pd.error??"โหลดข้อมูลธุรกิจไม่ได้");settings=defaultPresentation(pd.data);}data={settings:{...settings,heroImage:assets[0]},expectedUpdatedAt:p.version};}
  else {method="PUT";item!.images=[...(item!.images??[]),...assets];data={...catalog,expectedUpdatedAt:p.version};}
  const saved=await fetch(url,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(data)}),result=await saved.json();if(!saved.ok||!result.ok)throw Error(result.error??"บันทึกรูปไม่ได้");
  const read=await fetch(url,{cache:"no-store"}),latest=await read.json();if(!read.ok)throw Error("ยังตรวจผลรูปไม่ได้");
  const ids=p.target==="hero"?[latest.data.presentation?.heroImage?.id]:(p.target==="product"?latest.data.products:latest.data.materials).find((x:{id:string})=>x.id===p.id)?.images?.map((x:{id:string})=>x.id)??[];
  if(!assets.every(a=>ids.includes(a.id)))throw Error("ยังตรวจยืนยันผลรูปไม่ได้");
  setMessages(old=>old.map(x=>x===m?{...x,applied:true}:x));window.dispatchEvent(new Event("owner-data-changed"));
 }catch(e){setError(e instanceof Error?e.message:"บันทึกภาพไม่สำเร็จ")}finally{setBusy(false)}}
 async function confirmLogo(i:number){const m=messages[i],p=m.logo;if(!p||m.applied||busy)return;setVisualActive(i);setBusy(true);setError("");try{const url="/api/admin/business-sandbox?template=make-to-order",r=await fetch(url,{cache:"no-store"}),old=await r.json();if(!r.ok||old.updatedAt!==p.version)throw Error("ข้อมูลเปลี่ยนแล้ว กรุณาแนบไฟล์ใหม่");const form=new FormData();form.set("values",JSON.stringify({...old.data,expectedUpdatedAt:p.version}));form.set("originalMime",p.prepared.original.type);form.set("small",p.prepared.small,"small.webp");form.set("display",p.prepared.display,"display.webp");form.set("width",String(p.prepared.width));form.set("height",String(p.prepared.height));const res=await fetch(url,{method:"PUT",body:form}),d=await res.json();if(!res.ok||!d.ok)throw Error(d.error||"เปลี่ยนโลโก้ไม่สำเร็จ");setMessages(old=>old.map(x=>x===m?{...x,applied:true}:x));window.dispatchEvent(new Event("owner-data-changed"));}catch(e){setError(e instanceof Error?e.message:"เปลี่ยนโลโก้ไม่ได้")}finally{setBusy(false)}}
 async function confirmCustomerImport(index:number){const m=messages[index],p=m.customerPreview;if(!p?.indices.length||m.applied||busy)return;setVisualActive(index);setBusy(true);setError("");try{const r=await fetch("/api/admin/owner-customers/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"confirm",previewId:p.previewId,indices:p.indices,confirmed:true,sourceRequestId:m.id?.endsWith(":assistant")?m.id.slice(0,-10):undefined})}),d=await r.json();if(!r.ok)throw Error(d.error||"นำเข้าไม่สำเร็จ");if(d.receiptSaved===false)setError("บันทึกลูกค้าแล้ว แต่ยังซิงก์ประวัติไม่สำเร็จ กรุณาอย่าทำซ้ำ");setMessages(old=>old.map(x=>x===m?{...x,applied:true}:x));window.dispatchEvent(new Event("owner-data-changed"));}catch(e){setError(e instanceof Error?e.message:"นำเข้าไม่สำเร็จ")}finally{setBusy(false)}}
 async function confirmJob(index:number){const m=messages[index],p=m.jobProposal;if(!p||m.applied||busy)return;setVisualActive(index);setBusy(true);setError("");try{const action={...p.action,sourceRequestId:m.id?.endsWith(":assistant")?m.id.slice(0,-10):undefined};let body:BodyInit=JSON.stringify(action),headers:HeadersInit={"Content-Type":"application/json"};if(p.files?.length){const form=new FormData();form.set("input",JSON.stringify(action));for(const f of p.files)form.append("files",f);body=form;headers={};}const r=await fetch("/api/admin/owner-jobs",{method:"POST",headers,body}),d=await r.json();if(r.status===409&&d.outcome==="conflict"){setMessages(old=>old.map(x=>x===m?{...x,applied:true,visualPhase:"failed",jobResolution:String(d.message||"ข้อมูลเปลี่ยนแล้ว กรุณาตรวจสถานะล่าสุดและสั่งใหม่")}:x));setError("ข้อมูลเปลี่ยนแล้ว โปรดตรวจสถานะล่าสุดก่อนยืนยันใหม่");window.dispatchEvent(new Event("owner-data-changed"));return;}if(!r.ok)throw Error(d.error||"บันทึกงานไม่สำเร็จ");const path=typeof d.job?.id==="string"?"/admin/jobs-preview?job_id="+encodeURIComponent(d.job.id):undefined;setMessages(old=>old.map(x=>x===m?{...x,applied:true,path,jobResolution:d.outcome==="already_current"?String(d.message||"สถานะนี้ถูกบันทึกแล้ว ไม่บันทึกซ้ำ"):String(d.message||"บันทึกงานแล้ว")}:x));if(d.receiptSaved===false)setError("บันทึกงานแล้ว แต่ยังซิงก์ประวัติไม่ได้ กรุณาอย่าทำซ้ำ");if(path&&window.matchMedia("(min-width:1024px) and (orientation:landscape)").matches)onNavigate?.(path);window.dispatchEvent(new Event("owner-data-changed"));}catch(e){setError(e instanceof Error?e.message:"บันทึกงานไม่สำเร็จ")}finally{setBusy(false)}}
 async function execute(index:number,line=false){
  const m=messages[index];if(m.applied||m.stale||busy)return;
  let terminal=false;setBusy(true);setError("");setMessages(old=>old.map((x,i)=>i===index?{...x,visualPhase:"executing",visualError:undefined}:x));
  try{
   const isWeb=line&&m.line?.channel==="web";
   const r=await fetch(isWeb?"/api/admin/web-chat":line?"/api/admin/line-test-inbox/send":"/api/admin/owner-assistant-action",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(isWeb?{customer:m.line!.userId,body:m.line!.text,request_id:m.line!.requestId}:line?m.line:{confirmed:true,action:m.proposal?.action,version:m.proposal?.version,sourceRequestId:m.id?.endsWith(":assistant")?m.id.slice(0,-10):undefined})}),d=await r.json();
   if(!r.ok||!(line&&!isWeb?d.status==="accepted":d.ok)){terminal=r.status===409||d.status==="failed";throw Error(d.error??"ยังยืนยันผลไม่ได้");}
   setMessages(old=>old.map((x,i)=>i===index?{...x,applied:true,visualPhase:"complete"}:x));if(d.receiptSaved===false)setError((line?"ส่งแล้ว":"บันทึกแล้ว")+" แต่ยังซิงก์สถานะในประวัติ AI ผู้ช่วยไม่สำเร็จ กรุณาอย่าทำซ้ำ");window.dispatchEvent(new Event("owner-data-changed"));
  }catch(e){const message=e instanceof Error?e.message:"ยังไม่สำเร็จ";setMessages(old=>old.map((x,i)=>i===index?{...x,stale:terminal,visualPhase:"failed",visualError:message}:x));}finally{setBusy(false);}
 }

 function apply(index:number){
  const m=messages[index];if(!m.context||!m.changes?.length)return;
  if(!applyOwnerAssistantDraft(m.context,m.changes)){setError("ฟอร์มหรือข้อมูลเปลี่ยนแล้ว กรุณาขอให้ AI ตรวจอีกครั้งก่อนเติมร่าง");return;}
  setError("");setMessages(old=>old.map((x,i)=>i===index?{...x,applied:true}:x));
 }
 // Keep the composer compact, growing only while the owner types a longer message.
 useEffect(()=>{const el=composer.current;if(!el)return;el.style.height="auto";el.style.height=Math.min(120,Math.max(42,el.scrollHeight))+"px";},[text]);
 const tools:AssistantMenuAction[]=[
  {id:"attach",label:loadingFiles?"กำลังอ่านไฟล์…":"แนบไฟล์หรือรูปภาพ",icon:"clip",disabled:busy||loadingFiles,onSelect:()=>fileInput.current?.click()},
  {id:"image",label:imagesOpen?"ปิดสร้างภาพ":"สร้าง / แก้ไขภาพ",icon:"image",disabled:busy,onSelect:()=>{setImagePrompt(text);setImageFiles([]);setImageContinue(false);setImagesOpen(v=>!v)}},
  {id:"customer",label:roomPicking?"ยกเลิกเลือกลูกค้า":"เลือกลูกค้า",icon:"customer",disabled:busy,onSelect:()=>{if(roomPicking){setRoomPicking(false);setRoom("")}else void loadRooms()}},
  {id:"inspect",label:"ตรวจข้อมูลที่ยังขาด",icon:"spark",disabled:busy,onSelect:()=>{setText("ตรวจข้อมูลร้านว่ามีอะไรขาด");composer.current?.focus()}},
  ...utilityActions,
 ];
 // Linked save receipts belong to their originating assistant reply, not a second bubble.
 const linkedReceipts=new Map(messages.filter(m=>m.role==="notice"&&m.id?.endsWith(":notice")&&/^(?:บันทึกแล้ว:|ส่ง Web Chat แล้ว$|LINE รับคำขอแล้ว$)/.test(m.text)).map(m=>[m.id!.slice(0,-7)+":assistant",m]));
 const assistantIds=new Set(messages.filter(m=>m.role==="assistant"&&m.id).map(m=>m.id));
 return <div className="owner-assistant-chat owner-chat-clean">
  <div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",flex:"none",padding:"4px 10px",gap:6}} aria-label="เครื่องมือคุยสด"><button type="button" className="owner-chat-icon owner-chat-voice" aria-label="คุยสด" aria-pressed={voiceOpen} title="คุยสด" disabled={busy||listening} onClick={()=>setVoiceOpen(v=>!v)}><OwnerVoiceIcon/></button></div>
  {voiceOpen&&<OwnerVoicePanel onClose={()=>setVoiceOpen(false)}/>}
  <div className="owner-chat-toolbar"><div className="owner-chat-toolbar-start">{toolbarStart??<span className="owner-chat-caption">บทสนทนา</span>}</div><button type="button" className="owner-chat-new" disabled={busy||historyBusy||!conversationId} onClick={()=>void newConversation()}><AssistantIcon name="new"/> เริ่มบทสนทนาใหม่</button></div>
  {toolbarStatus}
  <div ref={threadRef} className="owner-assistant-thread" role="log" aria-live="polite">
   {(hasEarlier||archiveMore)&&conversationId&&<button type="button" className="owner-chat-load-history" disabled={busy||historyBusy} onClick={()=>void loadEarlier(!hasEarlier)}>{historyBusy?"กำลังโหลด…":"โหลดบทสนทนาก่อนหน้า ↑"}</button>}
   {historyIssue&&<small role="status">ยังโหลดประวัติไม่ได้ จะลองซิงก์อีกครั้ง</small>}
   {!messages.length&&<div className="owner-chat-empty"><h3>ให้ช่วยอะไรดีคะ?</h3><p>พิมพ์คำถามหรือบอกสิ่งที่อยากให้ช่วยได้เลย</p></div>}
   {messages.map((m,i)=>m.role==="notice"&&m.id?.endsWith(":notice")&&/^(?:บันทึกแล้ว:|ส่ง Web Chat แล้ว$|LINE รับคำขอแล้ว$)/.test(m.text)&&assistantIds.has(m.id.slice(0,-7)+":assistant")?null:<div className={"owner-assistant-bubble "+m.role} key={i}><small>{m.role==="user"?"คุณ":m.role==="notice"?"แจ้งเตือนจากระบบ":"AI ผู้ช่วย"}</small><p>{m.text}</p>{m.role==="assistant"&&m.id&&!m.applied&&linkedReceipts.has(m.id)&&<small role="status">✓ {linkedReceipts.get(m.id)!.text}</small>}{m.path&&<a href={m.path} onClick={e=>{if(onNavigate?.(m.path!))e.preventDefault()}}>เปิดดูรายละเอียด →</a>}{m.files?.map(f=><small className="owner-assistant-file" key={f}>📎 {f}</small>)}
    {auxiliaryPlan(m)&&<OwnerVisualAction plan={auxiliaryPlan(m)!} phase={m.visualPhase??(m.applied?"complete":visualActive===i&&busy?"executing":visualActive===i&&error?"failed":"preview")} onNavigate={onNavigate}/>}
    {m.demo&&<div className="owner-assistant-proposal"><strong>โหลดข้อมูลตัวอย่าง (ร้านว่างเท่านั้น)</strong><button type="button" disabled={busy||m.applied} onClick={()=>void confirmDemo(i)}>{m.applied?"บันทึกแล้ว":"ยืนยันเพิ่มข้อมูลตัวอย่าง"}</button></div>}{m.media&&<div className="owner-assistant-proposal"><strong>เพิ่มรูปต้นฉบับ</strong>{m.media.files.map((f,n)=><p key={n}>{f.name}</p>)}<button type="button" disabled={busy||m.applied} onClick={()=>void confirmMedia(i)}>{m.applied?"บันทึกรูปแล้ว":"ยืนยันบันทึกรูป"}</button></div>}{m.logo&&<div className="owner-assistant-proposal"><strong>โลโก้ใหม่ · {m.logo.prepared.original.name}</strong><small>{m.logo.prepared.width} × {m.logo.prepared.height}</small><button type="button" disabled={busy||m.applied} onClick={()=>void confirmLogo(i)}>{m.applied?"เปลี่ยนโลโก้แล้ว":"ยืนยันเปลี่ยนโลโก้"}</button></div>}{m.customerPreview&&<div className="owner-assistant-proposal"><strong>ตรวจลูกค้าซ้ำก่อนนำเข้า</strong>{m.customerPreview.rows.map(r=><label key={r.index} style={{display:"block"}}><input type="checkbox" checked={m.customerPreview!.indices.includes(r.index)} disabled={r.status!=="new"||m.applied||busy} onChange={e=>setMessages(old=>old.map(x=>x===m?{...x,customerPreview:{...m.customerPreview!,indices:e.target.checked?[...m.customerPreview!.indices,r.index]:m.customerPreview!.indices.filter(i=>i!==r.index)}}:x))}/> {r.customer.display_name} · {r.customer.company||""} · {r.status==="new"?"ลูกค้าใหม่":r.status==="existing"?"ลูกค้าเดิม":"ตรวจสอบเพิ่ม"}<small>{r.reason}</small></label>)}<button type="button" disabled={busy||m.applied||!m.customerPreview.indices.length} onClick={()=>void confirmCustomerImport(i)}>{m.applied?"บันทึกลูกค้าแล้ว":"ยืนยันเพิ่มลูกค้า "+m.customerPreview.indices.length+" ราย"}</button></div>}{m.jobProposal&&<div className="owner-assistant-proposal"><button type="button" disabled={busy||m.applied} onClick={()=>void confirmJob(i)}>{m.applied?"ตรวจสอบแล้ว":"ยืนยันบันทึกงาน"}</button>{m.jobResolution&&<p role="status">{m.jobResolution}</p>}</div>}{m.proposal&&<div className="owner-assistant-proposal"><strong>{m.proposal.title}</strong><OwnerVisualAction plan={proposalVisualPlan(m.proposal)} phase={m.visualPhase??(m.applied?"complete":"preview")} onNavigate={onNavigate} error={m.visualError}/><button type="button" disabled={busy||m.applied||m.stale} onClick={()=>void execute(i)}>{m.applied?"บันทึกแล้ว":m.stale?"ข้อเสนอเก่า · สั่งใหม่":"ยืนยันบันทึกข้อมูล"}</button></div>}{m.line&&<div className="owner-assistant-proposal"><strong>ตอบ {m.line.label}</strong><OwnerVisualAction plan={replyVisualPlan(m.line)} phase={m.visualPhase??(m.applied?"complete":"preview")} onNavigate={onNavigate} error={m.visualError}/><button type="button" disabled={busy||m.applied||m.stale} onClick={()=>void execute(i,true)}>{m.stale?"ข้อเสนอใช้ไม่ได้ · สั่งใหม่":m.applied?(m.line.channel==="web"?"ส่ง Web Chat แล้ว":"LINE รับคำขอแล้ว"):(m.line.channel==="web"?"ยืนยันส่งผ่าน Web Chat":"ส่งผ่าน Synapse · ใช้ Push")}</button><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(m.line!.text);setError("คัดลอกแล้ว")}catch{setError("คัดลอกไม่ได้")}}}>คัดลอกข้อความ</button>{m.line.channel!=="web"&&<ChatManagerLink channel="line" identity={m.line.userId}/>}</div>}{m.availability&&<div className="owner-assistant-proposal"><button type="button" disabled={m.applied||busy} onClick={()=>void applyAvailability(i)}>{m.applied?"อัปเดตสถานะแล้ว":"ยืนยันเปลี่ยนสถานะร้าน"}</button><small>บันทึกทันทีโดยไม่แก้ฟอร์มอื่น</small></div> }{!!m.changes?.length&&<div className="owner-assistant-proposal"><strong>ร่างที่จะเติม · {m.context?.title}</strong>{m.changes.map(c=><div key={c.key}><b>{c.label}</b><del>{c.before||"ยังไม่ได้กรอก"}</del><span>{c.value}</span></div>)}<button type="button" disabled={m.applied} onClick={()=>apply(i)}>{m.applied?"เติมร่างแล้ว":"เติมลงฟอร์มนี้"}</button><small>ต้องกดบันทึกในฟอร์มอีกครั้ง</small></div>}</div>)}
   {busy&&<p role="status">{visualActive!==null||messages.some(m=>m.visualPhase==="executing")?"กำลังดำเนินการตามคำสั่งที่ยืนยัน…":"กำลังอ่านข้อมูลและเตรียมคำตอบ…"}</p>}<div ref={bottom}/>
  </div>
  {imagesOpen&&<OwnerImagePanel key={imagePrompt} initialPrompt={imagePrompt||text} initialFiles={imageFiles} continueLatest={imageContinue} planned={plannedImage} preferenceText={imagePreference||undefined} sourceRequestId={imageSourceRequest} onNavigate={onNavigate} onClose={()=>{setImagesOpen(false);setPlannedImage(undefined);setImagePreference("")}}/>}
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
