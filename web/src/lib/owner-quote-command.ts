import type {OpenQuote} from "./chat-quote-requests";
export function quoteCommand(message:string){
 const q=message.trim();
 if(!/คำขอ(?:ประเมิน(?:ราคา)?|ราคา)|ใบประเมินราคา|คำขอใบเสนอราคา|ขอประเมินราคา/.test(q))return null;
 const reference=q.match(/#([a-zA-Z0-9_-]{4,128})/)?.[1];
 const interrogative=/ได้ไหม|หรือไม่|ยังไง|อย่างไร|หรือเปล่า|[?？]/.test(q);
 if(!interrogative&&/^(?:ช่วย|กรุณา)?\s*(?:ยกเลิก|ลบ)\s*(?:คำขอ|ใบ)/.test(q))return {kind:"change" as const,status:"cancelled" as const,reference};
 const change=/^(?:ช่วย|กรุณา)?\s*(?:ทำเครื่องหมาย|เปลี่ยนสถานะ|บันทึก|ตั้งสถานะ|ปรับสถานะ)/.test(q);
 if(change&&!interrogative){const labels=[["pending",/รอประเมินราคา/],["resolved",/ประเมินแล้ว/],["cancelled",/ยกเลิกแล้ว/]] as const;const matched=labels.filter(([,re])=>re.test(q));if(matched.length===1)return {kind:"change" as const,status:matched[0][0],reference};return null;}
 // Only read shortcuts. A request to draft/send/analyze or an unsupported change goes to Planner.
 if(change||/^(?:ช่วย|กรุณา)?\s*(?:ร่าง|ตอบ|ส่ง|เตรียม|วิเคราะห์|แนะนำ|คำนวณ)/.test(q))return null;
 if(/ตรวจ|ดู|สรุป|มี|อะไร|กี่|สถานะ|ค้าง|รอ|ของลูกค้า|รายการ/.test(q)&&!/ยกเลิก|ลบ|แก้ไข|เปลี่ยน|ปรับ|บันทึก|ตั้งสถานะ|ทำเครื่องหมาย/.test(q))return {kind:"read" as const};
 return null;
}
export function quoteDisplay(q:OpenQuote){
 const title=q.body.match(/สินค้า:\s*([^\n]+)/)?.[1]??q.body.split("\n")[0];
 const total=q.body.match(/จำนวนรวม:\s*([^\n]+)/)?.[1];
 const variants=q.body.match(/จำนวนแยกตามไซซ์:\s*([\s\S]*?)\nจำนวนรวม:/)?.[1]?.split("\n").filter(Boolean).slice(0,5).join("; ");
 const missing=[...q.body.matchAll(/^(วัตถุดิบหลัก|สีหลัก):\s*(ขอคำแนะนำ|ยังไม่ระบุ|ไม่ระบุ)\s*$/gm)].map(x=>x[1]);
 const decoration=q.body.match(/^งานตกแต่ง:\s*([^\n]+)/m)?.[1];
 const extra=[variants?"ไซซ์: "+variants:null,decoration&&decoration!=="ไม่มี"?"งานตกแต่ง: "+decoration:null,missing.length?"ข้อมูลที่ต้องยืนยันก่อนประเมิน: "+missing.join(" และ "):null].filter(Boolean);

 return "#"+q.source_id.slice(-8)+" · "+title.slice(0,140)+(total?" · จำนวนรวม "+total:"")+(extra.length?"\n"+extra.map(x=>"  "+x).join("\n"):"");
}
export function quoteListReply(requests:OpenQuote[]){
 const pending=requests.filter(q=>q.status==="pending"),unknown=requests.filter(q=>q.status==="unknown");
 return [pending.length?"มีคำขอรอประเมินราคา "+pending.length+" รายการค่ะ\n"+pending.map(quoteDisplay).join("\n"):"ยังไม่มีคำขอที่ยืนยันว่ารอประเมินราคาค่ะ",unknown.length?"พบคำขอเดิม "+unknown.length+" รายการที่ยังไม่ยืนยันสถานะ\n"+unknown.map(quoteDisplay).join("\n"):""].filter(Boolean).join("\n\n");
}

export function normalizeQuoteReply(reply:string,quotes:unknown){
 if(!Array.isArray(quotes)||!quotes.length)return reply;
 for(const q of quotes){if(typeof q?.source_id==="string"&&q.source_id.length>8){const id=q.source_id;reply=reply.replaceAll("#"+id,"#"+id.slice(-8)).replaceAll(id,"#"+id.slice(-8));}}
 const labels={unknown:"ยังไม่ยืนยันสถานะ",pending:"รอประเมินราคา",resolved:"ประเมินแล้ว",cancelled:"ยกเลิกแล้ว"};
 return reply.replace(/\b(unknown|pending|resolved|cancelled)\b/gi,m=>labels[m.toLowerCase() as keyof typeof labels]);
}
