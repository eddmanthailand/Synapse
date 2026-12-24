// Only fixed, validated shop preferences reach the customer model. Owner notes
// remain private advisory data; never concatenate free text into the system prompt.
export const shopResponseOptions={
 ai_response_tone:{label:"น้ำเสียง AI Admin",options:{"":"มาตรฐาน (สุภาพ เป็นธรรมชาติ)",friendly:"เป็นกันเอง",formal:"เป็นทางการ"}},
 ai_preliminary_estimates:{label:"อนุญาต AI Admin แจ้งราคาประเมินอัตโนมัติ",options:{"":"เปิด (ค่าเริ่มต้น)",on:"เปิด",off:"ปิด — ให้ Owner ตรวจราคา"}},
 ai_response_length:{label:"ความละเอียดคำตอบ",options:{"":"มาตรฐาน (กระชับ)",brief:"สั้น ตรงประเด็น",detailed:"อธิบายเพิ่มเติมเมื่อจำเป็น"}},
} as const;
export type ShopResponseKey=keyof typeof shopResponseOptions;
export const shopResponseKeys=Object.keys(shopResponseOptions) as ShopResponseKey[];
export function validShopResponseSetting(key:string,value:unknown):boolean {
 return Object.hasOwn(shopResponseOptions,key)&&typeof value==="string"&&Object.hasOwn(shopResponseOptions[key as ShopResponseKey].options,value);
}
export function shopResponseSettings(profile:Record<string,string>){
 return Object.fromEntries(shopResponseKeys.map(key=>[key,validShopResponseSetting(key,profile[key])?profile[key]:""])) as Record<ShopResponseKey,string>;
}
export function shopResponsePolicy(profile:Record<string,string>):string {
 const settings=shopResponseSettings(profile);
 const tone=settings.ai_response_tone==="friendly"?"เป็นกันเอง สุภาพ ไม่กดดัน":settings.ai_response_tone==="formal"?"สุภาพแบบเป็นทางการ":"";
 const length=settings.ai_response_length==="brief"?"ตอบสั้นแต่ไม่ละเงื่อนไขสำคัญ":settings.ai_response_length==="detailed"?"อธิบายรายละเอียดที่เกี่ยวข้องเพิ่มเติมเมื่อจำเป็น":"";
 return [tone,length].filter(Boolean).length?"\nรูปแบบคำตอบร้าน (ไม่เปลี่ยนกติกาความถูกต้อง ราคา หรือการส่งต่อ): "+[tone,length].filter(Boolean).join("; "):"";
}

/** Default preserves the pilot behavior. Invalid persisted values fail closed. */
export function allowsPreliminaryEstimates(profile:Record<string,string>):boolean {const v=profile.ai_preliminary_estimates;return v===undefined||v===""||v==="on";}

/** Narrow direct commands: questions and multiple/contradictory intents still need clarification. */
export function preliminaryEstimateCommand(text:string):"on"|"off"|null {
 const q=text.trim().replace(/^(?:ช่วย|กรุณา|ขอให้)\s*/,"").replace(/\s*(?:ให้หน่อย|หน่อย|ด้วยนะ|ด้วย|ค่ะ|ครับ|นะคะ)$/,"").trim();
 const m=q.match(/^(เปิด|ปิด)\s*(?:สวิตช์|การอนุญาต|การ)?\s*(?:ให้)?\s*(?:AI\s*Admin|เอไอแอดมิน)?\s*(?:แจ้ง|เสนอ|ตอบ|ส่ง)?\s*ราคาประเมิน(?:เบื้องต้น)?(?:อัตโนมัติ)?$/i);
 return m?m[1]==="เปิด"?"on":"off":null;
}
export function shopResponseLabel(key:ShopResponseKey,value:string){const options=shopResponseOptions[key].options as Record<string,string>;return options[value]??"ค่าที่ไม่รองรับ";}
