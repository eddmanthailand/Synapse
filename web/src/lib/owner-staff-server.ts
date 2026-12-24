import {testServer} from "@/lib/ai/test-server";
import {validateStaffAction,staffSameFields,type OwnerStaff} from "@/lib/owner-staff";
const table="synapse_test_owner_staff";
const columns="id,team_name,person_name,work_type,enabled,created_at,updated_at";
function database(){const db=testServer();if(!db)throw Error("ยังไม่พร้อมเชื่อมต่อทะเบียนทีม");return db;}
export async function listOwnerStaff(ownerId:string,activeOnly=false):Promise<OwnerStaff[]>{
 const db=database();let query=db.from(table).select(columns).eq("owner_id",ownerId).order("created_at",{ascending:true}).order("team_name",{ascending:true});
 if(activeOnly)query=query.eq("enabled",true);
 const {data,error}=await query;if(error)throw Error("อ่านทะเบียนทีมไม่สำเร็จ");
 return (data??[]) as OwnerStaff[];
}
export type StaffActionResult={outcome:"updated"|"already_current"|"conflict";staff:OwnerStaff;message:string};
export async function applyOwnerStaffChange(ownerId:string,raw:unknown):Promise<StaffActionResult>{
 const action=validateStaffAction(raw),db=database();
 const read=async()=>{const result=await db.from(table).select(columns).eq("owner_id",ownerId).eq("id",action.id).maybeSingle();if(result.error)throw Error("ตรวจสอบทะเบียนทีมไม่สำเร็จ");return result.data as OwnerStaff|null};
 const same=(row:OwnerStaff)=>staffSameFields(row,action.fields);
 const current=await read();
 if(current&&same(current))return {outcome:"already_current",staff:current,message:"ข้อมูลตรงกันอยู่แล้ว ไม่บันทึกซ้ำ"};
 if(action.action==="create"){
  if(current)return {outcome:"conflict",staff:current,message:"รหัสทีมมีข้อมูลแล้ว กรุณาตรวจสอบก่อนแก้ไข"};
  const {data,error}=await db.from(table).insert({id:action.id,owner_id:ownerId,...action.fields}).select(columns).single();
  if(error){if(error.code==="23505"){const raced=await read();if(raced&&same(raced))return {outcome:"already_current",staff:raced,message:"บันทึกแล้ว ไม่เพิ่มซ้ำ"};throw Error("มีชื่อทีมนี้แล้ว หรือรหัสข้อมูลซ้ำ");}throw Error("เพิ่มทีมไม่สำเร็จ");}
  return {outcome:"updated",staff:data as OwnerStaff,message:"เพิ่มทีมแล้ว"};
 }
 if(!current)throw Error("ไม่พบทีมในทะเบียนของคุณ");
 if(current.updated_at!==action.expected_updated_at)return {outcome:"conflict",staff:current,message:"ข้อมูลเปลี่ยนแล้ว กรุณาตรวจสอบและยืนยันใหม่"};
 const {data,error}=await db.from(table).update({...action.fields,updated_at:new Date().toISOString()}).eq("owner_id",ownerId).eq("id",action.id).eq("updated_at",action.expected_updated_at).select(columns).maybeSingle();
 if(error){if(error.code==="23505")throw Error("มีชื่อทีมนี้แล้ว");throw Error("บันทึกทีมไม่สำเร็จ");}
 if(!data){const latest=await read();if(!latest)throw Error("ไม่พบทีม");return same(latest)?{outcome:"already_current",staff:latest,message:"ข้อมูลตรงกันอยู่แล้ว ไม่บันทึกซ้ำ"}:{outcome:"conflict",staff:latest,message:"ข้อมูลเปลี่ยนแล้ว กรุณาตรวจสอบและยืนยันใหม่"};}
 return {outcome:"updated",staff:data as OwnerStaff,message:"บันทึกข้อมูลทีมแล้ว"};
}
