import {weekdays} from "./business-hours";
import {profileLabels} from "./owner-assistant-context";
import {businessSections} from "./owner-business-sections";
import {brandFieldKeys} from "./business-brand";
import {productPatchLabels,type Proposal} from "./owner-assistant-actions";
import {ownerCapabilities} from "./owner-capabilities";
export type VisualPhase="preview"|"executing"|"complete"|"failed";
export type VisualField={label:string;before?:unknown;after:unknown;key?:string;targetPath?:string};
export const profileFieldSection=(key:string)=>{if((brandFieldKeys as readonly string[]).includes(key))return 1;const i=businessSections.findIndex(s=>s.fields.some(([k])=>k===key));return i<0?0:i;};
export type VisualPlan={title:string;page:string;path:string;fields:VisualField[];verb:"บันทึก"|"ส่งข้อความ"|"เติมร่าง";completionLabel?:string;fieldKeys?:string[];};
type CustomerReply={userId:string;channel?:"line"|"web";text:string;label:string};
export function proposalVisualPlan(proposal:Proposal):VisualPlan{
 let page:string=ownerCapabilities.profile.label,path:string=ownerCapabilities.profile.path;
 if(proposal.area==="catalog"){page=proposal.action.kind==="presentation"?ownerCapabilities.showcase.label:ownerCapabilities.catalog.label;path=proposal.action.kind==="presentation"?ownerCapabilities.showcase.path:ownerCapabilities.catalog.path;}
 if(proposal.area==="operation"){
  const patch=proposal.action.patch;
  if(patch?.operation==="catalog_internal_cost"){page=ownerCapabilities.catalog.label;path=ownerCapabilities.catalog.path;const id=String(patch.itemId??"");const kind=patch.itemKind;if(kind==="product")path+="?view=products&product="+encodeURIComponent(id)+"&internal=1";else if(kind==="material")path+="?view=materials&material="+encodeURIComponent(id)+"&internal=1";else if(kind==="decoration")path+="?view=decorations&decoration="+encodeURIComponent(id)+"&internal=1";}else if(patch?.operation==="staff_create"||patch?.operation==="staff_edit"){page=ownerCapabilities.staff.label;path=ownerCapabilities.staff.path;}else if(patch?.operation==="catalog_publication"){page=ownerCapabilities.showcase.label;path=ownerCapabilities.showcase.path;}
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
 let fieldKeys:string[]|undefined;let fields:VisualField[]=proposal.changes;
 if(proposal.area==="profile"&&proposal.action.kind==="profile"&&proposal.action.patch){
  const keys=Object.keys(proposal.action.patch);
  fields=proposal.changes.map(change=>{const key=keys.find(k=>profileLabels[k]===change.label);return key?{...change,key,targetPath:ownerCapabilities.profile.path+"#section-"+profileFieldSection(key)}:change;});
  fieldKeys=fields.flatMap(f=>f.key?[f.key]:[]);
  path+="#section-"+profileFieldSection(fieldKeys[0]??"");
 }
 if(proposal.area==="profile"&&["hours","hours_copy","hours_exception","holiday","holiday_year"].includes(proposal.action.kind)){path=ownerCapabilities.profile.path+"#section-0";fields=fields.map(f=>{const k=proposal.action.kind==="hours_exception"?"hours:exceptions":proposal.action.kind.startsWith("holiday")?"hours:holidays":"hours:"+weekdays.indexOf(f.label as typeof weekdays[number]);return {...f,key:k,targetPath:path};});fieldKeys=[...new Set(fields.flatMap(f=>f.key?[f.key]:[]))];}
 if(proposal.area==="catalog"&&proposal.action.kind==="product"&&proposal.action.id!=="new"&&proposal.action.patch){
  const keys=Object.keys(proposal.action.patch);fields=fields.map(change=>{const key=keys.find(k=>productPatchLabels[k]===change.label);return key?{...change,key:"product:"+key,targetPath:path}:change;});fieldKeys=fields.flatMap(f=>f.key?[f.key]:[]);
 }
 return {title:proposal.title,page,path,fields,verb:"บันทึก",fieldKeys};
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

/** Visual-only deletion and insertion; never updates form state. Progress 0..1. */
export function playbackText(before:string,after:string,progress:number){const a=Array.from(before),b=Array.from(after),p=Math.min(1,Math.max(0,progress));return p<.35?a.slice(0,Math.ceil(a.length*(1-p/.35))).join(""):b.slice(0,Math.ceil(b.length*((p-.35)/.65))).join("");}
