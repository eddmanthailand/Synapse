import type {Proposal} from "./owner-assistant-actions";
import {ownerCapabilities} from "./owner-capabilities";
export type VisualPhase="preview"|"executing"|"complete"|"failed";
export type VisualField={label:string;before?:unknown;after:unknown};
export type VisualPlan={title:string;page:string;path:string;fields:VisualField[];verb:"บันทึก"|"ส่งข้อความ"|"เติมร่าง";completionLabel?:string;fieldKeys?:string[];};
type CustomerReply={userId:string;channel?:"line"|"web";text:string;label:string};
export function proposalVisualPlan(proposal:Proposal):VisualPlan{
 let page:string=ownerCapabilities.profile.label,path:string=ownerCapabilities.profile.path;
 if(proposal.area==="catalog"){page=proposal.action.kind==="presentation"?ownerCapabilities.showcase.label:ownerCapabilities.catalog.label;path=proposal.action.kind==="presentation"?ownerCapabilities.showcase.path:ownerCapabilities.catalog.path;}
 if(proposal.area==="operation"){
  const patch=proposal.action.patch;
  if(patch?.operation==="catalog_publication"){page=ownerCapabilities.showcase.label;path=ownerCapabilities.showcase.path;}
  else{
   page=ownerCapabilities.customers.label;path=ownerCapabilities.customers.path;
   if(patch?.channel==="web"||patch?.operation==="web_sender"||patch?.operation==="web_waiting")path=ownerCapabilities.webchat.path;
   const raw=patch?.identityKey??patch?.customerId??patch?.userId,key=typeof raw==="string"?raw:"";
   if(key&&patch?.operation!=="crm_link")path+=(path.includes("?")?"&":"?")+"customer="+encodeURIComponent(key);
  }
 }
 if(proposal.area==="catalog"&&proposal.action.id&&proposal.action.id!=="new"){
  if(proposal.action.kind==="product")path+="?view=products&product="+encodeURIComponent(proposal.action.id);
  if(proposal.action.kind==="material")path+="?view=materials&material="+encodeURIComponent(proposal.action.id);
 }
 let fieldKeys:string[]|undefined;
 if(proposal.area==="profile"&&proposal.action.kind==="profile"&&proposal.action.patch){
  fieldKeys=Object.keys(proposal.action.patch);
  const first=fieldKeys[0],section=first?.startsWith("ai_")||first==="intake"?6:first==="privacy"?7:first==="workflow"?3:first==="proof"?4:first==="files"?5:0;
  path+="#section-"+section;
 }
 return {title:proposal.title,page,path,fields:proposal.changes,verb:"บันทึก",fieldKeys};
}
export function replyVisualPlan(reply:CustomerReply):VisualPlan{
 const path=reply.channel==="web"?ownerCapabilities.webchat.path:ownerCapabilities.customers.path;
 return {title:"ตอบ "+reply.label,page:ownerCapabilities.customers.label,path:path+(path.includes("?")?"&":"?")+"customer="+encodeURIComponent(reply.userId),fields:[{label:"ข้อความที่จะส่ง",after:reply.text}],verb:"ส่งข้อความ",completionLabel:reply.channel==="web"?"ส่ง Web Chat แล้ว":"LINE รับคำขอส่งแล้ว"};
}
export function visualSteps(phase:VisualPhase,verb:VisualPlan["verb"],completionLabel?:string){return [
 {label:"ตรวจข้อมูลและเตรียมคำสั่ง",state:"done"},
 {label:"แสดงตัวอย่างก่อน"+verb,state:"done"},
 {label:phase==="preview"?"รอยืนยัน"+verb:phase==="executing"?"กำลัง"+verb:phase==="complete"?(completionLabel??verb+"แล้ว"):"ยังยืนยันผลไม่ได้",state:phase==="complete"?"done":phase==="failed"?"failed":phase==="executing"?"active":"waiting"}
] as const;}
