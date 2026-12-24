export type AvailabilityMode="closed"|"open";
export type AvailabilityOverride={mode:"closed";until:string|null}|{mode:"open";until:string};
export type AvailabilityCommand=AvailabilityOverride|{mode:"clear"};
const bangkokOffset=7*3600000;
export const bangkokInput=(date:Date)=>new Date(+date+bangkokOffset).toISOString().slice(0,16);
export const availabilityTime=(until:string|null)=>until===null?"จนกว่าจะเปิดเอง":new Intl.DateTimeFormat("th-TH",{timeZone:"Asia/Bangkok",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(until));
export function validateAvailability(raw:unknown,now=new Date()):AvailabilityCommand|null{
 if(!raw||typeof raw!=="object")return null;const r=raw as {mode?:unknown;until?:unknown};
 if(r.mode==="clear")return {mode:"clear"};
 if(r.mode==="closed"&&r.until===null)return {mode:"closed",until:null};
 if((r.mode!=="closed"&&r.mode!=="open")||typeof r.until!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{3})?)?(?:Z|\+07:00)$/.test(r.until))return null;
 const end=Date.parse(r.until);if(!Number.isFinite(end)||end<=+now||end>+now+24*3600000)return null;
 return {mode:r.mode,until:new Date(end).toISOString()};
}
export function activeAvailability(raw:unknown,now=new Date()):AvailabilityOverride|null{
 if(!raw||typeof raw!=="object")return null;const r=raw as {mode?:unknown;until?:unknown;until_at?:unknown};
 const until=r.until!==undefined?r.until:r.until_at;
 if(r.mode==="closed"&&until===null)return {mode:"closed",until:null};
 if((r.mode!=="closed"&&r.mode!=="open")||typeof until!=="string"||!Number.isFinite(Date.parse(until))||Date.parse(until)<=+now)return null;
 return {mode:r.mode,until:new Date(until).toISOString()};
}
const thaiNums:Record<string,number>={หนึ่ง:1,สอง:2,สาม:3,สี่:4,ห้า:5,หก:6,เจ็ด:7,แปด:8,เก้า:9,สิบ:10,สิบเอ็ด:11,สิบสอง:12};
export function availabilityCommand(text:string,now=new Date()):AvailabilityCommand|"needs_time"|null{
 const s=text.trim().replace(/^(?:ช่วย|รบกวน)\s*/,"").replace(/(?:นะครับ|นะคะ|ครับ|ค่ะ|หน่อย|นะ)\s*$/,"").trim();
 if(/^(?:เปิดร้าน|กลับมาเปิดร้าน|กลับมาแล้ว|ยกเลิก(?:การ)?ปิดร้านชั่วคราว|ใช้เวลาทำการเดิม)$/.test(s))return {mode:"clear"};
 const m=/^(?:วันนี้\s*)?(ปิดร้าน(?:ชั่วคราว)?|ไม่สะดวก|ร้านปิด|เปิดร้านชั่วคราว)\s*(?:ตั้งแต่ตอนนี้\s*)?(?:ไป)?\s*(?:จนถึง|ถึง|จนกว่า)?\s*(.*)$/.exec(s);
 if(!m)return null;
 const mode:AvailabilityMode=m[1].startsWith("เปิด")?"open":"closed";
 const time=m[2].trim().replace(/^ประมาณ\s*/,"").replace(/(?:นะครับ|นะคะ|ครับ|ค่ะ|หน่อย|นะ)\s*$/,"").trim();let end:Date|null=null;
 if(mode==="closed"&&(unknownReturnTime(time)||/^(?:จะ)?(?:เปิดเอง|กลับมา(?:แล้ว)?จะเปิดเอง|กลับมาแล้วค่อยเปิด|ไม่ทราบเวลากลับ|ไม่รู้เวลากลับ|ยังไม่แน่ใจว่าจะกลับ(?:มา)?เมื่อไหร่|ไม่กำหนดเวลา|ไม่รู้ว่าจะกลับ(?:มา)?เมื่อไหร่)$/.test(time)))return {mode:"closed",until:null};
 const duration=/^(\d{1,3})\s*(นาที|ชั่วโมง)$/.exec(time);
 if(duration)end=new Date(+now+Number(duration[1])*(duration[2]==="ชั่วโมง"?3600000:60000));
 else{
  const clock=/^(\d{1,2})[:.](\d{2})(?:\s*น\.?)?$/.exec(time);
  const colloquial=/^(บ่าย|โมงเช้า|ตี|เที่ยง|[\s]*)\s*([1-9]|1[0-2]|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบสอง|สิบเอ็ด|สิบ)?\s*(?:โมง)?\s*(ครึ่ง)?$/.exec(time);
  const suffix=/^([1-9]|1[0-2]|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบสอง|สิบเอ็ด|สิบ)\s*(โมงเช้า|โมงเย็น|ทุ่ม)\s*(ครึ่ง)?$/.exec(time);
  let h:number|undefined,min=0;
  if(clock){h=+clock[1];min=+clock[2];}
  else if(suffix){const n=thaiNums[suffix[1]]??Number(suffix[1]);if(suffix[2]==="โมงเช้า"&&n>=6&&n<=11)h=n;else if(suffix[2]==="โมงเย็น"&&n>=4&&n<=6)h=n+12;else if(suffix[2]==="ทุ่ม"&&n>=1&&n<=5)h=n+18;min=suffix[3]?30:0;}
  else if(colloquial){const n=thaiNums[colloquial[2]]??Number(colloquial[2]);if(colloquial[1]==="บ่าย"&&n>=1&&n<=5)h=n+12;else if(colloquial[1]==="ตี"&&n>=1&&n<=5)h=n;else if(colloquial[1]==="เที่ยง")h=12;else if(colloquial[1]==="โมงเช้า"&&n>=6&&n<=11)h=n;min=colloquial[3]?30:0;}
  if(h!==undefined&&h<24&&min<60)end=new Date(bangkokInput(now).slice(0,10)+"T"+String(h).padStart(2,"0")+":"+String(min).padStart(2,"0")+"+07:00");
 }
 return end?validateAvailability({mode,until:end.toISOString()},now)??"needs_time":"needs_time";
}
export function unknownReturnTime(text:string){return /^(?:ยัง)?(?:ไม่ทราบ|ไม่รู้|ไม่แน่ใจ|ไม่กำหนด|ไม่ได้กำหนด|ไม่ระบุ|ไม่ได้ระบุ)(?:เวลา(?:กลับ(?:มา)?)?|ว่าจะกลับ(?:มา)?เมื่อไหร่|ว่าจะกลับ(?:มา)?กี่โมง)?(?:ครับ|ค่ะ|นะคะ|นะครับ)?$/.test(text.trim().replace(/\s+/g,""));}
/** A reply to a structured time question must not fall through to a paid model. */
export function availabilityFollowup(text:string,mode:AvailabilityMode,now=new Date()):AvailabilityCommand|"needs_time"|"cancel"{
 const clean=text.trim().replace(/(?:นะครับ|นะคะ|ครับ|ค่ะ|หน่อย|นะ)\s*$/,"").trim();
 if(/^(ยกเลิก|ไม่ต้อง|ไม่เอาแล้ว)$/.test(clean))return "cancel";
 if(mode==="closed"&&unknownReturnTime(clean))return {mode:"closed",until:null};
 return availabilityCommand((mode==="closed"?"ปิดร้านถึง ":"เปิดร้านชั่วคราวถึง ")+clean,now)??"needs_time";
}
export async function writeAvailability(command:AvailabilityCommand){
 const res=await fetch("/api/admin/business-availability",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(command)});const data=await res.json();if(!res.ok)throw Error(data.error??"บันทึกสถานะไม่สำเร็จ");return data.availability as AvailabilityOverride|null;
}
