import {parseBusinessHours,weekdays} from "@/lib/business-hours";
import {allowsPreliminaryEstimates,shopResponseOptions,shopResponseSettings} from "@/lib/ai/shop-response-settings";
import {profileLabels} from "@/lib/owner-assistant-context";
export function wantsBusinessOverview(text:string){
 const q=text.trim().replace(/[?？]/g,"");
 return /(?:ข้อมูลธุรกิจ|ข้อมูลร้าน|ตั้งค่าธุรกิจ)/.test(q)&&!/แก้|เปลี่ยน|บันทึก|ส่ง|ลบ|เพิ่ม|เปิดใช้|ปิดใช้/.test(q)&&/เป็นยังไง|เป็นอย่างไร|ยังไงบ้าง|อย่างไรบ้าง|สรุป|ภาพรวม|ตรวจ|ตั้งค่า.*อะไร|มีอะไรบ้าง|ขอดู/.test(q);
}
export function businessOverview(profile:Record<string,string>){
 const value=(key:string)=>profile[key]?.trim()||"ยังไม่ได้บันทึก";
 const hours=parseBusinessHours(profile.hours_weekly??"");
 const slots=hours?.days.map((d,i)=>weekdays[i]+": "+(d.mode==="open"?d.ranges.map(r=>r.start+"–"+r.end).join(", "):({closed:"ปิด",appointment:"ตามนัด",all_day:"เปิด 24 ชม.",unset:"ยังไม่ได้กำหนด"} as const)[d.mode]))??["ยังอ่านเวลาทำการไม่ได้"];
 const settings=shopResponseSettings(profile);
 const options=(key:"ai_response_tone"|"ai_response_length")=>(shopResponseOptions[key].options as Record<string,string>)[settings[key]];
 const filled=Object.keys(profileLabels).filter(k=>profile[k]?.trim()).length;
 const core=["name","type","physical_address","service_area","workflow","intake"];
 return ["สรุปข้อมูลธุรกิจจากข้อมูลที่บันทึกไว้ในระบบค่ะ",...core.map(k=>profileLabels[k]+": "+(value(k).length>200?value(k).slice(0,200)+"…":value(k))),"เวลาทำการ: "+slots.join(" · "),"AI Admin: "+options("ai_response_tone")+" / "+options("ai_response_length"),"แจ้งราคาประเมินอัตโนมัติ: "+(allowsPreliminaryEstimates(profile)?"เปิด":"ปิด"),"มีข้อมูลบันทึกแล้ว "+filled+" ช่อง (รวมช่องเสริม ไม่ได้หมายความว่าทุกช่องจำเป็น)"].join("\n");
}
