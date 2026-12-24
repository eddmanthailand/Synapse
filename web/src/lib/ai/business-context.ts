import { contactFields, contactLink } from "@/lib/business-contact";
import { parseBusinessHours, weekdays, type DayHours } from "@/lib/business-hours";
import { parseAnnualHolidays, referenceHoliday } from "@/lib/business-holidays";
import { businessPinHref, parseBusinessLocation } from "@/lib/business-pin";
import {activeAvailability, availabilityTime, type AvailabilityOverride} from "@/lib/business-availability";
import { brandFieldKeys } from "@/lib/business-brand";

const bytes=(v:unknown)=>Buffer.byteLength(JSON.stringify(v),"utf8");
const dateShift=(date:string,days:number)=>{const d=new Date(date+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
const dayIndex=(date:string)=>(new Date(date+"T00:00:00Z").getUTCDay()+6)%7;
const minute=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3,5));
function localNow(now:Date){
 const fmt=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 const p=Object.fromEntries(fmt.formatToParts(now).map(x=>[x.type,x.value]));
 return {date:p.year+"-"+p.month+"-"+p.day,time:p.hour+":"+p.minute};
}
const modeLabel=(h:DayHours)=>h.mode==="open"?h.ranges.map(r=>r.start+"–"+r.end+(minute(r.end)<minute(r.start)?" (ถึงวันถัดไป)":"")).join(", "):({unset:"ไม่ระบุ",closed:"ปิด",appointment:"เฉพาะนัดหมาย",all_day:"24 ชั่วโมง"} as const)[h.mode];

export function businessSchedule(profile:Record<string,string>,query:string,now=new Date(),override?:AvailabilityOverride|null){
 const weekly=parseBusinessHours(profile.hours_weekly??"");
 const annual=parseAnnualHolidays(profile.holiday_calendar??"");
 const local=localNow(now);
 const closure=(date:string)=>annual?.[date.slice(0,4)]?.includes(date)??false;
 const dayInfo=(date:string)=>{
  const exception=weekly?.exceptions.find(e=>e.date===date);
  const hours=closure(date)?{mode:"closed",ranges:[]} as DayHours:exception?.hours??weekly?.days[dayIndex(date)]??{mode:"unset",ranges:[]} as DayHours;
  return {hours,source:closure(date)?"วันหยุดที่ร้านกำหนด":exception?"เวลาพิเศษที่ร้านกำหนด":"เวลาประจำสัปดาห์",calendarConfigured:annual!==null&&Object.hasOwn(annual,date.slice(0,4))};
 };
 const today=dayInfo(local.date),yesterday=dayInfo(dateShift(local.date,-1)),t=minute(local.time);
 let status="ไม่ระบุ";
 if(today.hours.mode==="appointment")status="เฉพาะนัดหมาย";
 else if(today.hours.mode==="all_day")status="เปิดตามตาราง";
 else if(today.hours.mode==="open"||today.hours.mode==="closed")status="ปิดตามตาราง";
 if(today.hours.mode==="open"&&today.hours.ranges.some(r=>{const a=minute(r.start),b=minute(r.end);return t>=a&&(b<a||t<b);}))status="เปิดตามตาราง";
 if(today.source==="เวลาประจำสัปดาห์"&&yesterday.hours.mode==="open"&&yesterday.hours.ranges.some(r=>minute(r.end)<minute(r.start)&&t<minute(r.end)))status="เปิดตามตาราง (ช่วงข้ามวัน)";
 if(!today.calendarConfigured&&status.startsWith("เปิด"))status+=" แต่ยังไม่ได้ยืนยันปฏิทินวันหยุดปีนี้";
 const active=activeAvailability(override,now);
 if(active)status=active.mode==="closed"?"ไม่สะดวกพบลูกค้าชั่วคราว":"เปิดชั่วคราว";
 const next=dateShift(local.date,1),year=local.date.slice(0,4),nextYear=String(Number(year)+1);
 const requested=new Set<string>([local.date,next]);
 const addDate=(y:number,m:number,d:number,implicitYear=false)=>{
  if(y>=2400)y-=543;
  let iso=String(y).padStart(4,"0")+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0");
  if(implicitYear&&iso<local.date)iso=String(y+1)+iso.slice(4);
  const parsed=new Date(iso+"T00:00:00Z");
  if(Number.isFinite(+parsed)&&parsed.toISOString().slice(0,10)===iso)requested.add(iso);
 };
 const currentYear=Number(local.date.slice(0,4));
 for(const m of query.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g))addDate(+m[1],+m[2],+m[3]);
 for(const m of query.matchAll(/(?:^|[^\d])([0-3]?\d)\/([01]?\d)(?:\/(\d{4}))?(?![\d/])/g))addDate(m[3]?+m[3]:currentYear,+m[2],+m[1],!m[3]);
 const months=["มกราคม|ม\\.?ค\\.?","กุมภาพันธ์|ก\\.?พ\\.?","มีนาคม|มี\\.?ค\\.?","เมษายน|เม\\.?ย\\.?","พฤษภาคม|พ\\.?ค\\.?","มิถุนายน|มิ\\.?ย\\.?","กรกฎาคม|ก\\.?ค\\.?","สิงหาคม|ส\\.?ค\\.?","กันยายน|ก\\.?ย\\.?","ตุลาคม|ต\\.?ค\\.?","พฤศจิกายน|พ\\.?ย\\.?","ธันวาคม|ธ\\.?ค\\.?"];
 months.forEach((month,i)=>{for(const m of query.matchAll(new RegExp("(?:^|[^0-9])([0-3]?[0-9])\\s*(?:"+month+")(?:\\s*(?:พ\\.ศ\\.\\s*)?([0-9]{4}))?","g")))addDate(m[2]?+m[2]:currentYear,i+1,+m[1],!m[2]);});
 if(query.includes("มะรืน"))requested.add(dateShift(local.date,2));
 weekdays.forEach((name,i)=>{if(query.includes("วัน"+name))requested.add(dateShift(local.date,(i-dayIndex(local.date)+7)%7));});
 // Named public holidays serve as date lookup only; never create a shop closure.
 if(/ปีใหม่|สงกรานต์|มาฆบูชา|วิสาขบูชา|ฉัตรมงคล|วันแม่|วันพ่อ|รัฐธรรมนูญ|สิ้นปี|วันจักรี|เข้าพรรษา|อาสาฬหบูชา/.test(query)){
  for(let i=0;i<366;i++){const date=dateShift(local.date,i),name=referenceHoliday(date);if(name&&query.match(/ปีใหม่|สงกรานต์|มาฆบูชา|วิสาขบูชา|ฉัตรมงคล|วันแม่|วันพ่อ|รัฐธรรมนูญ|สิ้นปี|วันจักรี|เข้าพรรษา|อาสาฬหบูชา/)?.some(s=>name.includes(s)))requested.add(date);}
 }
 const upcoming=Object.values(annual??{}).flat().filter(d=>d>=local.date).sort();
 const exceptions=weekly?.exceptions.filter(e=>e.date>=local.date).sort((a,b)=>a.date.localeCompare(b.date))??[];
 const day=(date:string)=>{const d=dayInfo(date);return {date,hours:modeLabel(d.hours),source:d.source,calendarConfigured:d.calendarConfigured};};
 return {
  timezone:"Asia/Bangkok",localDate:local.date,localTime:local.time,nowStatus:status,temporary:active?{...active,untilLocal:availabilityTime(active.until),afterExpiry:active.until?"กลับไปใช้เวลาทำการเดิม ไม่รับประกันว่าเปิดหลังหมดเวลา":"ยังไม่ทราบเวลาที่จะกลับมา ต้องรอ Owner คืนสถานะด้วยตนเอง"}:null,
  weekly:weekly?Object.fromEntries(weekly.days.map((d,i)=>[weekdays[i],modeLabel(d)])):null,
  holidayCalendar:{configuredYears:[year,nextYear].filter(y=>annual&&Object.hasOwn(annual,y)),upcomingClosures:upcoming.slice(0,8),moreClosures:upcoming.length>8},
  relevantDates:[...requested].slice(0,10).map(day),
  upcomingSpecialHours:exceptions.slice(0,4).map(e=>day(e.date)),
 };
}

const groups=[
 {keys:["legal_name","physical_address","service_area","location"],match:/ที่อยู่|อยู่ที่|พิกัด|แผนที่|สาขา|ส่งถึง|พื้นที่|ติดต่อ|เบอร์|โทร|อีเมล|บริษัท|contact|address/i},
 {keys:["hours"],match:/เปิด|ปิด|หยุด|เวลา|นัดหมาย|วันทำการ|hours/i},
 {keys:["story","brand",...brandFieldKeys],match:/ประวัติ|แบรนด์|จุดเด่น|พันธกิจ|วิสัยทัศน์|ค่านิยม|ต่างจาก|กลุ่มลูกค้า|ความเชี่ยวชาญ|เกี่ยวกับ/i},
 {keys:["workflow","intake"],match:/ขั้นตอน|เริ่ม|สั่ง|เตรียม|ผลิต|ตัวอย่าง|ระยะเวลา|กี่วัน|ข้อมูล|process/i},
 {keys:["proof"],match:/ผลงาน|รับรอง|ประสบการณ์|มาตรฐาน|น่าเชื่อถือ/i},
];

/** Explicit public field projection; never copy files, private data, arbitrary keys or instructions.
 * Query-relevant sections get priority within a bounded context. */
export function businessContext(profile:Record<string,string>,query:string,now=new Date(),paymentTerms?:string,override?:AvailabilityOverride|null){
 const text=(k:string,max=500)=>typeof profile[k]==="string"?profile[k].trim().slice(0,max):"";
 const output:Record<string,unknown>={};
 for(const k of ["name","type"])if(text(k))output[k]=text(k,200);
 const scheduleRelevant=/เปิด|ปิด|หยุด|เวลา|นัดหมาย|วันทำการ|เข้าไป|เข้าร้าน|ที่ร้าน|หน้าร้าน|สะดวก|วันนี้|พรุ่งนี้|มะรืน|วันจันทร์|วันอังคาร|วันพุธ|วันพฤหัส|วันศุกร์|วันเสาร์|วันอาทิตย์|วันที่|ปีใหม่|สงกรานต์|hours|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}/i.test(query);
 const schedule=businessSchedule(profile,query,now,override);
 const scheduleSet=schedule.weekly&&Object.values(schedule.weekly).some(v=>v!=="ไม่ระบุ")||schedule.holidayCalendar.configuredYears.length>0||schedule.upcomingSpecialHours.length>0;
 const budget=3600;
 const incomplete=new Set<string>();
 // Reserve a small amount for the incompleteness indicator. Never interpret an
 // omitted field as a negative answer, and prioritize the topic the customer asks.
 const add=(k:string,v:unknown)=>{if(v===undefined||v===null||v==="")return;output[k]=v;if(bytes(output)>budget-180){delete output[k];incomplete.add(k);}};
 const paymentRelevant=/มัดจำ|ชำระ|จ่าย|เงิน|โอน|เครดิต|vat|ภาษี|payment/i.test(query);
 const putPayment=()=>{if(paymentTerms?.trim()){add("paymentTerms",paymentTerms.trim().slice(0,paymentRelevant?800:220));if(paymentTerms.trim().length>(paymentRelevant?800:220))incomplete.add("paymentTerms");}};
 if(scheduleRelevant||schedule.temporary)add("schedule",schedule);
 const contacts=Object.fromEntries(contactFields.filter(f=>text(f.key)&&contactLink(f.key,text(f.key))).map(f=>[f.key,text(f.key)]));
 const pin=parseBusinessLocation({location_place_id:text("location_place_id"),location_latitude:text("location_latitude"),location_longitude:text("location_longitude")});
 const contactRelevant=groups[0].match.test(query);
 const putContacts=()=>{if(Object.keys(contacts).length)add("contacts",contacts);if(pin)add("map",businessPinHref(pin,text("name")));};
 if(paymentRelevant)putPayment();
 if(contactRelevant)putContacts();
 const putGroup=(group:typeof groups[number])=>{for(const key of group.keys){
  // Structured hours are authoritative; legacy text is additional information only.
  if(text(key)){const raw=profile[key].trim(),limit=group.match.test(query)?600:220,value=raw.slice(0,limit);if(raw.length>limit)incomplete.add(key);if(key==="hours")add("serviceHoursNote",{scope:"หน้าร้านและเจ้าหน้าที่เท่านั้น ไม่จำกัดเวลาของ AI Admin",note:value});else add(key,value);}
 }};
 groups.filter(g=>g.match.test(query)).forEach(putGroup);
 if(!paymentRelevant)putPayment();
 if(!contactRelevant)putContacts();
 groups.filter(g=>!g.match.test(query)).forEach(putGroup);
 if(!scheduleRelevant&&scheduleSet)add("schedule",schedule);
 if(incomplete.size)output.partialFields=[...incomplete].slice(0,8);
 while(bytes(output)>budget&&Array.isArray(output.partialFields)&&(output.partialFields as string[]).length>1)(output.partialFields as string[]).pop();
 return output;
}
