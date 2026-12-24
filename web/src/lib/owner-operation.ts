/** Explicit server-validated operation registry. No arbitrary URL/method or selector. */
import {staffDisplayName} from "@/lib/web-chat/sender";
import {isLineUserId} from "@/lib/line/webhook";
export const ownerOperationGuide="สำหรับปุ่มบริหารร้าน ใช้ action:{kind:\"operation\",patch:{operation:\"catalog_publication\",enabled:boolean}} หรือ web_waiting {customerId:string,waiting:boolean}, web_sender {displayName:string}, line_control {userId:string,enabled:boolean}, crm_link {customerId:string,channel:\"web\"|\"line\",identityKey:string}. ใช้รหัสจากผลอ่านข้อมูลจริงหรือห้องที่เลือกเท่านั้น; ทุกคำสั่งต้องให้ Owner ยืนยันและตรวจสถานะก่อนบันทึก; ถ้าไม่พบ/หลายคนให้ถามเพิ่ม ห้ามเชื่อมลูกค้าจากชื่ออย่างเดียว.";
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export type OwnerOperation=
 |{operation:"catalog_publication";enabled:boolean}
 |{operation:"web_waiting";customerId:string;waiting:boolean}
 |{operation:"web_sender";displayName:string}
 |{operation:"line_control";userId:string;enabled:boolean}
 |{operation:"crm_link";customerId:string;channel:"web"|"line";identityKey:string};
export function parseOwnerOperation(input:unknown):OwnerOperation{
 const a=input as Record<string,unknown>|null;if(!a||typeof a!=="object"||Array.isArray(a))throw Error("คำสั่งไม่ถูกต้อง");
 const exact=(keys:string[])=>Object.keys(a).every(k=>keys.includes(k));
 switch(a.operation){
 case "catalog_publication":if(exact(["operation","enabled"])&&typeof a.enabled==="boolean")return {operation:a.operation,enabled:a.enabled};break;
 case "web_waiting":if(exact(["operation","customerId","waiting"])&&uuid(a.customerId)&&typeof a.waiting==="boolean")return {operation:a.operation,customerId:a.customerId,waiting:a.waiting};break;
 case "web_sender":{const displayName=staffDisplayName(a.displayName);if(exact(["operation","displayName"])&&displayName)return {operation:a.operation,displayName};break;}
 case "line_control":if(exact(["operation","userId","enabled"])&&typeof a.userId==="string"&&isLineUserId(a.userId)&&typeof a.enabled==="boolean")return {operation:a.operation,userId:a.userId,enabled:a.enabled};break;
 case "crm_link":if(exact(["operation","customerId","channel","identityKey"])&&uuid(a.customerId)&&typeof a.identityKey==="string"&&(a.channel==="web"&&uuid(a.identityKey)||a.channel==="line"&&isLineUserId(a.identityKey)))return {operation:a.operation,customerId:a.customerId,channel:a.channel,identityKey:a.identityKey};break;
 }
 throw Error("คำสั่งหรือข้อมูลไม่รองรับ");
}
export function ownerOperationLabel(op:OwnerOperation){
 switch(op.operation){case "catalog_publication":return "เผยแพร่แค็ตตาล็อก";case "web_waiting":return "ให้คนดูแล Web Chat";case "web_sender":return "ชื่อผู้ตอบ Web Chat";case "line_control":return "AI Admin ในห้อง LINE";case "crm_link":return "เชื่อมตัวตนลูกค้า";}
}

export function directOwnerOperation(text:string,selectedRoom?:string):OwnerOperation|null{
 const q=text.trim().replace(/^(?:ช่วย|กรุณา)\s*/,"").replace(/\s*(?:ให้หน่อย|หน่อย|ด้วย|ค่ะ|ครับ|นะคะ)$/,"").trim();
 const pub=q.match(/^(เปิด|ปิด|ยกเลิก|หยุด)\s*(?:การ)?เผยแพร่\s*แค็?ต{1,2}าล็อก(?:สินค้า)?$/i);
 if(pub)return {operation:"catalog_publication",enabled:pub[1]==="เปิด"};
 const room=q.match(/^(เปิด|ปิด)\s*AI\s*Admin\s*(?:ใน)?ห้องนี้$/i);
 if(room&&selectedRoom){const enabled=room[1]==="เปิด";if(selectedRoom.startsWith("web:")&&uuid(selectedRoom.slice(4)))return {operation:"web_waiting",customerId:selectedRoom.slice(4),waiting:!enabled};if(isLineUserId(selectedRoom))return {operation:"line_control",userId:selectedRoom,enabled};}
 const sender=q.match(/^(?:ตั้ง|เปลี่ยน|แก้)ชื่อผู้ตอบ(?:\s*Web Chat|เว็บแชต)?\s*(?:เป็น|:|：)\s*(.+)$/i);
 if(sender){const displayName=staffDisplayName(sender[1]);if(displayName)return {operation:"web_sender",displayName};}
 return null;
}
