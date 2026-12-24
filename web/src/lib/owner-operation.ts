/** Explicit server-validated operation registry. No arbitrary URL/method or selector. */
import {costKinds,parseCost,validCostKind,validCostId,type CostKind,type CostValue} from "./catalog-internal-cost"; import {isChatProfileField,validChatIdentity,validLineManagerLink,type ChatChannel,type ChatProfileField} from "./owner-chat-profile";
import {validateStaffFields,type StaffFields} from "./owner-staff";
import {staffDisplayName} from "@/lib/web-chat/sender";
import {isLineUserId} from "@/lib/line/webhook";
const internalCostGuide="Staff roster read: operationContext.staff is actual internal staff/team names, roles and active status. Read and summarize in Owner chat only; list team and responsible person when requested. For roster writes use action:{kind:\"operation\",patch:{operation:\"staff_create\",fields:{team_name,person_name,work_type:cutting|sewing|packing|shipping|other,enabled:true}}} (do not assign id) or {kind:\"operation\",patch:{operation:\"staff_edit\",id:exact saved team ID,patch:{...only explicit changed fields}}}. Pause/restore via staff_edit patch.enabled=false/true. If name matches multiple teams, ask which; never invent an ID. No accounts, invitations, rights, deletion, or customer sharing. "+"For explicit Owner-only cost requests use action:{kind:\"operation\",patch:{operation:\"catalog_internal_cost\",itemKind:\"product\"|\"material\"|\"decoration\",itemId:actual saved ID,unit_cost_satang:integer or null,cost_unit:string,notes:string}}. 1 baht = 100 satang. Only include fields Owner specifies; use verified items from operationContext.internalCosts; never send internal costs, profit or notes to a customer or include them in lineReply. "; export const ownerOperationGuide=internalCostGuide+"สำหรับปุ่มบริหารร้าน ใช้ action:{kind:\"operation\",patch:{operation:\"catalog_publication\",enabled:boolean}} หรือ web_waiting {customerId:string,waiting:boolean}, web_sender {displayName:string}, line_control {userId:string,enabled:boolean}, crm_profile {channel:web หรือ line,identityKey:string,field:display_name หรือ phone หรือ email หรือ company หรือ notes,value:string|null}, quote_request_state {channel:web หรือ line,identityKey:string,sourceId:string,status:pending หรือ resolved หรือ cancelled} ใช้รหัสคำขอจริงจาก quoteRequests เท่านั้น; crm_link {customerId:string,channel:\"web\"|\"line\",identityKey:string}. ใช้รหัสจากผลอ่านข้อมูลจริงหรือห้องที่เลือกเท่านั้น; ทุกคำสั่งต้องให้ Owner ยืนยันและตรวจสถานะก่อนบันทึก; ถ้าไม่พบ/หลายคนให้ถามเพิ่ม ห้ามเชื่อมลูกค้าจากชื่ออย่างเดียว.";
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export type OwnerOperation= |({operation:"catalog_internal_cost";itemKind:CostKind;itemId:string}&Partial<CostValue>)
 |{operation:"staff_create";id:string;fields:StaffFields}
 |{operation:"staff_edit";id:string;patch:Partial<StaffFields>}
 |{operation:"catalog_publication";enabled:boolean}
 |{operation:"web_waiting";customerId:string;waiting:boolean}
 |{operation:"web_sender";displayName:string}
 |{operation:"line_control";userId:string;enabled:boolean}
 |{operation:"crm_link";customerId:string;channel:"web"|"line";identityKey:string}
 |{operation:"crm_profile";channel:ChatChannel;identityKey:string;field:ChatProfileField;value:string|null}
 |{operation:"crm_manager_link";channel:ChatChannel;identityKey:string;value:string|null}
 |{operation:"quote_request_state";channel:ChatChannel;identityKey:string;sourceId:string;status:"pending"|"resolved"|"cancelled"};
export function parseOwnerOperation(input:unknown):OwnerOperation{
 const a=input as Record<string,unknown>|null;if(!a||typeof a!=="object"||Array.isArray(a))throw Error("คำสั่งไม่ถูกต้อง");
 const exact=(keys:string[])=>Object.keys(a).every(k=>keys.includes(k));
 switch(a.operation){
 case "catalog_internal_cost":{if(!exact(["operation","itemKind","itemId","unit_cost_satang","cost_unit","notes"])||!validCostKind(a.itemKind)||!validCostId(a.itemId))break;const patch:Partial<CostValue>={};if(Object.hasOwn(a,"unit_cost_satang")){if(!(a.unit_cost_satang===null||Number.isSafeInteger(a.unit_cost_satang)&&Number(a.unit_cost_satang)>=0&&Number(a.unit_cost_satang)<=9999999999))break;patch.unit_cost_satang=a.unit_cost_satang as number|null;}if(Object.hasOwn(a,"cost_unit")){if(typeof a.cost_unit!=="string"||a.cost_unit.length>80)break;patch.cost_unit=a.cost_unit.trim();}if(Object.hasOwn(a,"notes")){if(typeof a.notes!=="string"||a.notes.length>1000)break;patch.notes=a.notes;}if(!Object.keys(patch).length)break;return {operation:a.operation,itemKind:a.itemKind,itemId:a.itemId,...patch};}
 case "staff_create":if(exact(["operation","id","fields"])&&uuid(a.id)){const fields=validateStaffFields(a.fields);return {operation:a.operation,id:a.id,fields};}break;
 case "staff_edit":if(exact(["operation","id","patch"])&&uuid(a.id)&&a.patch&&typeof a.patch==="object"&&!Array.isArray(a.patch)){
  const patch=a.patch as Record<string,unknown>,keys=Object.keys(patch);if(!keys.length||keys.some(k=>!["team_name","person_name","work_type","enabled"].includes(k)))break;
  const typed=validateStaffFields({team_name:"placeholder",person_name:"placeholder",work_type:"other",enabled:true,...patch});
  return {operation:a.operation,id:a.id,patch:Object.fromEntries(keys.map(k=>[k,typed[k as keyof StaffFields]])) as Partial<StaffFields>};
 }break;
 case "catalog_publication":if(exact(["operation","enabled"])&&typeof a.enabled==="boolean")return {operation:a.operation,enabled:a.enabled};break;
 case "web_waiting":if(exact(["operation","customerId","waiting"])&&uuid(a.customerId)&&typeof a.waiting==="boolean")return {operation:a.operation,customerId:a.customerId,waiting:a.waiting};break;
 case "web_sender":{const displayName=staffDisplayName(a.displayName);if(exact(["operation","displayName"])&&displayName)return {operation:a.operation,displayName};break;}
 case "line_control":if(exact(["operation","userId","enabled"])&&typeof a.userId==="string"&&isLineUserId(a.userId)&&typeof a.enabled==="boolean")return {operation:a.operation,userId:a.userId,enabled:a.enabled};break;
 case "crm_profile":if(exact(["operation","channel","identityKey","field","value"])&&(a.channel==="web"||a.channel==="line")&&validChatIdentity(a.channel,a.identityKey)&&isChatProfileField(a.field)&&(a.value===null||typeof a.value==="string"&&a.value.length<=1000))return {operation:a.operation,channel:a.channel,identityKey:a.identityKey,field:a.field,value:a.value};break;
 case "crm_manager_link":if(exact(["operation","channel","identityKey","value"])&&(a.channel==="web"||a.channel==="line")&&validChatIdentity(a.channel,a.identityKey)&&(a.value===null||validLineManagerLink(a.value)))return {operation:a.operation,channel:a.channel,identityKey:a.identityKey,value:a.value===null?null:validLineManagerLink(a.value)!};break;
 case "quote_request_state":if(exact(["operation","channel","identityKey","sourceId","status"])&&(a.channel==="web"||a.channel==="line")&&validChatIdentity(a.channel,a.identityKey)&&typeof a.sourceId==="string"&&a.sourceId.length>0&&a.sourceId.length<=128&&(a.status==="pending"||a.status==="resolved"||a.status==="cancelled"))return {operation:a.operation,channel:a.channel,identityKey:a.identityKey,sourceId:a.sourceId,status:a.status};break;
 case "crm_link":if(exact(["operation","customerId","channel","identityKey"])&&uuid(a.customerId)&&typeof a.identityKey==="string"&&(a.channel==="web"&&uuid(a.identityKey)||a.channel==="line"&&isLineUserId(a.identityKey)))return {operation:a.operation,customerId:a.customerId,channel:a.channel,identityKey:a.identityKey};break;
 }
 throw Error("คำสั่งหรือข้อมูลไม่รองรับ");
}
export function ownerOperationLabel(op:OwnerOperation){
 switch(op.operation){case "staff_create":return "เพิ่มทีม";case "staff_edit":return "แก้ไขทะเบียนทีม";case "catalog_internal_cost":return "ข้อมูลต้นทุนภายใน";case "catalog_publication":return "เผยแพร่แค็ตตาล็อก";case "web_waiting":return "เปลี่ยนผู้ดูแล Web Chat";case "web_sender":return "ชื่อผู้ตอบ Web Chat";case "line_control":return "AI Admin ในห้อง LINE";case "crm_link":return "เชื่อมตัวตนลูกค้า";case "crm_profile":return "แก้ข้อมูลลูกค้า";case "crm_manager_link":return "บันทึกลิงก์ห้อง LINE OA";case "quote_request_state":return "เปลี่ยนสถานะคำขอประเมินราคา";}
}

export function directOwnerOperation(text:string,selectedRoom?:string):OwnerOperation|null{
 const q=text.trim().replace(/^(?:ช่วย|กรุณา)\s*/,"").replace(/\s*(?:ให้หน่อย|หน่อย|ด้วย|ค่ะ|ครับ|นะคะ)$/,"").trim();
 const pub=q.match(/^(เปิด|ปิด|ยกเลิก|หยุด)\s*(?:การ)?เผยแพร่\s*แค็?ต{1,2}าล็อก(?:สินค้า)?$/i);
 if(pub)return {operation:"catalog_publication",enabled:pub[1]==="เปิด"};
 const room=q.match(/^(เปิด|ปิด)\s*AI\s*Admin\s*(?:ใน)?ห้องนี้$/i);
 if(room&&selectedRoom){const enabled=room[1]==="เปิด";if(selectedRoom.startsWith("web:")&&uuid(selectedRoom.slice(4)))return {operation:"web_waiting",customerId:selectedRoom.slice(4),waiting:!enabled};if(isLineUserId(selectedRoom))return {operation:"line_control",userId:selectedRoom,enabled};}
 const profile=q.match(/^(?:ตั้ง|เปลี่ยน|แก้(?:ไข)?)\s*(ชื่อลูกค้า|เบอร์โทรลูกค้า|อีเมลลูกค้า|บริษัทลูกค้า|หมายเหตุลูกค้า)(?:ห้องนี้)?\s*(?:เป็น|:|：)\s*(.+)$/i);
 if(profile&&selectedRoom){const channel=selectedRoom.startsWith("web:")?"web":"line",identityKey=channel==="web"?selectedRoom.slice(4):selectedRoom;const field=({"ชื่อลูกค้า":"display_name","เบอร์โทรลูกค้า":"phone","อีเมลลูกค้า":"email","บริษัทลูกค้า":"company","หมายเหตุลูกค้า":"notes"} as const)[profile[1] as "ชื่อลูกค้า"];if(field&&validChatIdentity(channel,identityKey))return {operation:"crm_profile",channel,identityKey,field,value:profile[2]};}
 const manager=q.match(/^(?:ตั้ง|เปลี่ยน|บันทึก)ลิงก์ห้อง LINE OA\s*(?:เป็น|:|：)\s*(https:\/\/[^\s]+)$/i);
 if(manager&&selectedRoom){const channel=selectedRoom.startsWith("web:")?"web":"line",identityKey=channel==="web"?selectedRoom.slice(4):selectedRoom,value=validLineManagerLink(manager[1]);if(value&&validChatIdentity(channel,identityKey))return {operation:"crm_manager_link",channel,identityKey,value};}
 const sender=q.match(/^(?:ตั้ง|เปลี่ยน|แก้)ชื่อผู้ตอบ(?:\s*Web Chat|เว็บแชต)?\s*(?:เป็น|:|：)\s*(.+)$/i);
 if(sender){const displayName=staffDisplayName(sender[1]);if(displayName)return {operation:"web_sender",displayName};}
 return null;
}
