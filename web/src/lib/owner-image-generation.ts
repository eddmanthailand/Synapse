export const imageBucket='business-sandbox-owner-images';
export const imageMaxBytes=8_000_000;
export const pngMagic=[137,80,78,71,13,10,26,10];
export function isSafePng(bytes:Uint8Array){return bytes.length>=33&&bytes.length<=imageMaxBytes&&pngMagic.every((n,i)=>bytes[i]===n)&&String.fromCharCode(...bytes.slice(12,16))==='IHDR'&&new DataView(bytes.buffer,bytes.byteOffset).getUint32(16)>0&&new DataView(bytes.buffer,bytes.byteOffset).getUint32(16)<=4096&&new DataView(bytes.buffer,bytes.byteOffset).getUint32(20)>0&&new DataView(bytes.buffer,bytes.byteOffset).getUint32(20)<=4096;}
export function parseImageUsage(result:unknown,headers:Headers){const r=result as {usage?:{cost?:number;prompt_tokens?:number;completion_tokens?:number}};const u=r?.usage;const generation=headers.get('X-Generation-Id'),provider=headers.get('X-Provider-Name');if(!generation||!provider||typeof u?.cost!=='number'||!Number.isFinite(u.cost)||u.cost<0||!Number.isSafeInteger(u.prompt_tokens)||!Number.isSafeInteger(u.completion_tokens)||u.prompt_tokens!<0||u.completion_tokens!<0)return null;return {generation,provider,cost:u.cost,input:u.prompt_tokens!,output:u.completion_tokens!};}
/** Only explicit visual creation/edit commands entered by the authenticated Owner. */
export function imageCommand(text:string):"generate"|"edit"|null{
 const s=text.trim().replace(/^(?:ช่วย|กรุณา|ขอให้|ลอง)\s*/,"");
 if(/(?:วิเคราะห์|อ่าน|อธิบาย|ตรวจสอบ|แนะนำ|วิธี|ทำยังไง|อย่างไร|ได้ไหม\?|ทำได้ไหม)/i.test(s))return null;
 if(/^(?:สร้าง|ทำ|วาด|ออกแบบ|เจน|generate|create|draw)\s*(?:ภาพ|รูป|image|picture)/i.test(s))return "generate";
 if(/^(?:แก้ไข|แก้|ปรับ|เปลี่ยน|edit|modify)\s*(?:ภาพ|รูป|image|picture)/i.test(s))return "edit";
 return null;
}
