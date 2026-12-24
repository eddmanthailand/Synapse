import {staffKinds,staffKindLabels,staffSameFields,validateStaffAction,validateStaffFields,type StaffAction,type StaffFields,type OwnerStaff} from "@/lib/owner-staff";
/** Provide this only with owner-scoped rows. Returned proposals still need Owner confirmation and execute the same server validator. */
export const staffAssistantGuide=`Staff directory (พนักงานและสิทธิ์) is a roster of team labels and responsible people, NOT an authentication identity. It cannot create accounts, invitations or access. Read staffContext.staff (id,team_name,person_name,work_type,enabled,updated_at) or use staffQuery:{active?:boolean,work_type?:cutting|sewing|packing|shipping|other,query?:string}; system computes known results. For Owner-requested roster change use staffAction:{action:"create",fields:{team_name,person_name,work_type,enabled:true}} or staffAction:{action:"edit",id:exact existing id,patch:{...only explicit changed fields}}. For enable/disable use same edit patch.enabled true/false. Only use exact known ID from staffContext; ask a specific question if ambiguous. Never delete staff, infer privileges, or rewrite unrelated fields. Server prepares a versioned proposal; Owner confirms before actual save. No-op matches should be reported without another write.`;
const fieldKeys=["team_name","person_name","work_type","enabled"] as const;
const labels:Record<keyof StaffFields,string>={team_name:"ชื่อทีม",person_name:"ผู้รับผิดชอบ",work_type:"ประเภทงาน",enabled:"สถานะ"};
const valueLabel=(key:keyof StaffFields,value:StaffFields[keyof StaffFields])=>key==="work_type"?staffKindLabels[value as StaffFields["work_type"]]:key==="enabled"?value?"ใช้งาน":"พักใช้งาน":String(value);
function record(raw:unknown):Record<string,unknown>{if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("คำสั่งทะเบียนทีมไม่ถูกต้อง");return raw as Record<string,unknown>;}
function allowed(v:Record<string,unknown>,keys:readonly string[]){if(Object.keys(v).some(k=>!keys.includes(k)))throw Error("ทะเบียนทีมไม่รองรับฟิลด์หรือสิทธิ์ที่ขอ")}
export type StaffAssistantProposal={title:string;action:StaffAction;changes:{label:string;before:string;after:string}[];alreadyCurrent:boolean};
export function prepareStaffProposal(raw:unknown,rows:OwnerStaff[],newId=()=>crypto.randomUUID()):StaffAssistantProposal{
 const v=record(raw);
 if(v.action==="create"){
  allowed(v,["action","fields"]);const fields=validateStaffFields(v.fields);
  if(rows.some(row=>row.team_name.toLocaleLowerCase()===fields.team_name.toLocaleLowerCase()))throw Error("มีชื่อทีมนี้ในทะเบียนแล้ว กรุณาแก้ไขทีมเดิม");
  return {title:"เพิ่มทีม "+fields.team_name,action:validateStaffAction({action:"create",id:newId(),fields,confirmed:true}),changes:fieldKeys.map(key=>({label:labels[key],before:"—",after:valueLabel(key,fields[key])})),alreadyCurrent:false};
 }
 if(v.action!=="edit")throw Error("รองรับเพิ่มและแก้ไขทีมเท่านั้น");
 allowed(v,["action","id","patch"]);const row=rows.find(r=>r.id===v.id);if(!row)throw Error("ไม่พบทีมในทะเบียน กรุณาระบุชื่อทีมที่ชัดเจน");
 const patch=record(v.patch);allowed(patch,fieldKeys);if(!Object.keys(patch).length)throw Error("ไม่ได้ระบุข้อมูลที่ต้องการแก้");
 const before:StaffFields={team_name:row.team_name,person_name:row.person_name,work_type:row.work_type,enabled:row.enabled};
 const fields=validateStaffFields({...before,...patch});
 if(rows.some(r=>r.id!==row.id&&r.team_name.toLocaleLowerCase()===fields.team_name.toLocaleLowerCase()))throw Error("มีชื่อทีมนี้ในทะเบียนแล้ว");
 return {title:"แก้ข้อมูล "+row.team_name,action:validateStaffAction({action:"edit",id:row.id,expected_updated_at:row.updated_at,fields,confirmed:true}),changes:fieldKeys.filter(key=>fields[key]!==before[key]).map(key=>({label:labels[key],before:valueLabel(key,before[key]),after:valueLabel(key,fields[key])})),alreadyCurrent:staffSameFields(fields,before)};
}
export function filterStaffQuery(raw:unknown,rows:OwnerStaff[]):OwnerStaff[]{
 const q=record(raw);allowed(q,["active","work_type","query"]);
 if(q.active!==undefined&&typeof q.active!=="boolean")throw Error("สถานะไม่ถูกต้อง");
 if(q.work_type!==undefined&&!(staffKinds as readonly unknown[]).includes(q.work_type))throw Error("ประเภทงานไม่ถูกต้อง");
 if(q.query!==undefined&&(typeof q.query!=="string"||q.query.length>100))throw Error("ข้อความค้นหาไม่ถูกต้อง");
 const name=String(q.query??"").trim().toLowerCase();
 return rows.filter(row=>(q.active===undefined||q.active===row.enabled)&&(q.work_type===undefined||q.work_type===row.work_type)&&(!name||[row.team_name,row.person_name,staffKindLabels[row.work_type]].join(" ").toLowerCase().includes(name)));
}
