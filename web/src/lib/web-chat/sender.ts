export const defaultStaffName="เจ้าของร้าน";
export function staffDisplayName(value:unknown){
 if(typeof value!=="string")return null;
 const clean=value.normalize("NFKC").trim().replace(/\s+/g," ");
 if(!clean||clean.length>60||/[\p{Cc}\p{Cf}]/u.test(value)||/\bAI\s*Admin\b/i.test(clean)||/^(?:AI|ระบบ|ลูกค้า|คุณ)$/i.test(clean))return null;
 return clean;
}
export function senderLabel(author:string,displayName?:string|null){
 if(author==="ai")return "AI Admin";
 if(author==="system")return "ระบบ";
 if(author==="customer")return "คุณ";
 return author==="owner"?staffDisplayName(displayName)??defaultStaffName:"ไม่ทราบผู้ส่ง";
}
