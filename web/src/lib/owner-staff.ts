export const ownerStaffPath="/admin/staff-preview";
export const staffKinds=["cutting","sewing","packing","shipping","other"] as const;
export type StaffWorkType=typeof staffKinds[number];
export const staffKindLabels:Record<StaffWorkType,string>={cutting:"ตัด",sewing:"เย็บ",packing:"แพ็ก",shipping:"ขนส่ง",other:"อื่น ๆ"};
export type StaffFields={team_name:string;person_name:string;work_type:StaffWorkType;enabled:boolean};
export type OwnerStaff=StaffFields&{id:string;created_at:string;updated_at:string};
export type StaffAction={action:"create";id:string;fields:StaffFields;confirmed:true}|{action:"edit";id:string;fields:StaffFields;expected_updated_at:string;confirmed:true};
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function record(value:unknown):Record<string,unknown>{
 if(!value||typeof value!=="object"||Array.isArray(value))throw Error("ข้อมูลทีมไม่ถูกต้อง");
 return value as Record<string,unknown>;
}
function keys(value:Record<string,unknown>,allowed:string[]){
 if(Object.keys(value).some(k=>!allowed.includes(k)))throw Error("ไม่รองรับข้อมูลนี้ในทะเบียนผู้รับผิดชอบ");
}
export function validateStaffFields(raw:unknown):StaffFields{
 const v=record(raw);keys(v,["team_name","person_name","work_type","enabled"]);
 const clean=(text:unknown)=>{if(typeof text!=="string")throw Error("กรุณาระบุชื่อ");const result=text.trim();if(!result||result.length>100||/[\u0000-\u001f\u007f]/.test(result))throw Error("ชื่อควรมี 1–100 ตัวอักษร");return result};
 if(typeof v.work_type!=="string"||!(staffKinds as readonly string[]).includes(v.work_type)||typeof v.enabled!=="boolean")throw Error("ประเภทงานหรือสถานะไม่ถูกต้อง");
 return {team_name:clean(v.team_name),person_name:clean(v.person_name),work_type:v.work_type as StaffWorkType,enabled:v.enabled};
}
export function validateStaffAction(raw:unknown):StaffAction{
 const v=record(raw);keys(v,["action","id","fields","expected_updated_at","confirmed"]);
 if(v.confirmed!==true)throw Error("ต้องยืนยันการบันทึกข้อมูลทีม");
 if(typeof v.id!=="string"||!uuidPattern.test(v.id))throw Error("รหัสทีมไม่ถูกต้อง");
 const fields=validateStaffFields(v.fields);
 if(v.action==="create"&&v.expected_updated_at===undefined)return {action:"create",id:v.id,fields,confirmed:true};
 if(v.action==="edit"&&typeof v.expected_updated_at==="string"&&Number.isFinite(Date.parse(v.expected_updated_at)))return {action:"edit",id:v.id,fields,expected_updated_at:v.expected_updated_at,confirmed:true};
 throw Error("คำสั่งหรือรุ่นข้อมูลไม่ถูกต้อง");
}
export const staffSameFields=(a:StaffFields,b:StaffFields)=>a.team_name===b.team_name&&a.person_name===b.person_name&&a.work_type===b.work_type&&a.enabled===b.enabled;
export const staffAssignmentLabel=(entry:OwnerStaff)=>entry.team_name+" · "+entry.person_name;
