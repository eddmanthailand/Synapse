export const superAdminCapabilities=[
 {label:"ภาพรวมระบบ",href:"/admin",aliases:["ภาพรวมระบบ","ภาพรวม","หน้าหลัก"],icon:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",scope:"เปิดภาพรวม"},
 {label:"การเชื่อมต่อ",href:"/admin/connections",aliases:["การเชื่อมต่อ","สถานะการเชื่อมต่อ"],icon:"M9 3v5 M15 3v5 M7 8h10v3a5 5 0 0 1-10 0z M12 16v5",scope:"อ่านสถานะและ usage จริง; เปิดหน้าการเชื่อมต่อ"},
 {label:"AI Model",href:"/admin/ai-model",aliases:["ai model","โมเดล ai","ตั้งค่าโมเดล","โมเดล"],icon:"M12 2l2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5z M19 2v4 M17 4h4",scope:"อ่านและเสนอแก้โมเดลหลัก โมเดลสำรอง และ Markup โดยผู้ดูแลยืนยัน; เปิดหน้าตั้งค่า"},
 {label:"ฟอร์มธุรกิจ",href:"/admin/business-forms",aliases:["ฟอร์มธุรกิจ","แม่แบบธุรกิจ"],icon:"M6 3h8l4 4v14H6z M14 3v5h5 M9 12h6 M9 16h6",scope:"เปิดรายการแม่แบบ; ยังไม่แก้ข้อมูล Owner จากแชตนี้"},
 {label:"Owner และบริการ",href:null,aliases:["owner และบริการ","สมาชิก"],icon:"M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9.5 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M17 5a3 3 0 1 1 0 6",scope:"ยังไม่เปิดใช้งาน"},
 {label:"Landing Page",href:null,aliases:["landing page","หน้าเว็บ"],icon:"M3 4h18v16H3z M3 9h18 M7 13h10 M7 16h6",scope:"ยังไม่เปิดใช้งาน"},
] as const;
export function superAdminNavigate(text:string){
 const q=text.trim().replace(/^(?:ช่วย|กรุณา)\s*/,"").replace(/^(?:เปิด|ไปที่|ไป|แสดง|ขอดู)\s*(?:หน้า|เมนู)?\s*/i,"").replace(/\s*(?:ให้หน่อย|หน่อย|ค่ะ|ครับ)$/,"").trim().toLowerCase();
 if(q===text.trim().toLowerCase())return null;
 return superAdminCapabilities.find(c=>(c.aliases as readonly string[]).includes(q))??null;
}
export type AdminChatMessage={role:"user"|"assistant";text:string};
export function boundedAdminHistory(raw:unknown):AdminChatMessage[]|null{
 if(!Array.isArray(raw)||raw.length>40)return null;
 const result:AdminChatMessage[]=[];let bytes=0;
 for(const m of [...raw].reverse()){
  if(!m||!["user","assistant"].includes(m.role)||typeof m.text!=="string"||m.text.length>6000)return null;
  const n=new TextEncoder().encode(m.text).length;if(bytes+n>10000)break;
  result.unshift({role:m.role,text:m.text});bytes+=n;
 }
 return result;
}

const profiles=["owner_ai_admin","super_admin_ai_admin","owner_image_generation","super_admin_image_generation"] as const;
type Profile=typeof profiles[number];
type ModelSetting={profile:string;model_id:string|null;backup_model_id:string|null;markup_multiplier:number|string|null;updated_at:string};
export type AdminModelProposal={profile:Profile;modelId:string|null;backupModelId:string|null;markupMultiplier:number|null;expectedUpdatedAt:string|null;before:{modelId:string|null;backupModelId:string|null;markupMultiplier:number|null}};
export function adminModelProposal(raw:unknown,settings:ModelSetting[],message:string):AdminModelProposal|null{
 if(!/(?:ตั้ง|เปลี่ยน|แก้|อัปเดต|กำหนด|ปรับ|ยกเลิก|ลบ).*(?:โมเดล|model|markup|มาร์กอัป)/i.test(message))return null;
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>,profile=r.profile as Profile;
 if(!profiles.includes(profile)||Object.keys(r).some(k=>!["profile","modelId","backupModelId","markupMultiplier"].includes(k)))return null;
 const old=settings.find(s=>s.profile===profile);
 const before={modelId:old?.model_id??null,backupModelId:old?.backup_model_id??null,markupMultiplier:old?.markup_multiplier==null?null:Number(old.markup_multiplier)};
 const modelId=Object.hasOwn(r,"modelId")?r.modelId:before.modelId,backupModelId=Object.hasOwn(r,"backupModelId")?r.backupModelId:before.backupModelId,markupMultiplier=Object.hasOwn(r,"markupMultiplier")?r.markupMultiplier:before.markupMultiplier;
 const valid=(v:unknown):v is string|null=>v===null||(typeof v==="string"&&/^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._:/-]*$/i.test(v)&&v.length<=200);
 if(!valid(modelId)||!valid(backupModelId)||(backupModelId!==null&&(!modelId||backupModelId===modelId)))return null;
 if(markupMultiplier!==null&&(typeof markupMultiplier!=="number"||!Number.isFinite(markupMultiplier)||markupMultiplier<1||markupMultiplier>1000))return null;
 if(profile.startsWith("super_admin")&&(!modelId||markupMultiplier!==null))return null;
 if(profile.startsWith("owner")&&!modelId&&markupMultiplier===null)return null;
 if(modelId===before.modelId&&backupModelId===before.backupModelId&&markupMultiplier===before.markupMultiplier)return null;
 return {profile,modelId,backupModelId,markupMultiplier,expectedUpdatedAt:old?.updated_at??null,before};
}
