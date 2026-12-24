import type {Customer} from "@/lib/owner-customers";
export function customerSearchCommand(text:string):string|null{
 const q=text.trim().replace(/^(?:ช่วย|กรุณา)\s*/,"").replace(/\s*(?:ให้หน่อย|หน่อย|ค่ะ|ครับ|นะคะ)$/,"").trim();
 const m=q.match(/^(?:ค้นหา|หาข้อมูล|หาชื่อ)ลูกค้า\s*(?:ชื่อ|บริษัท|เบอร์|อีเมล)?\s*[:：]?\s*(.+)$/);
 return m&&m[1].trim().length<=200?m[1].trim():null;
}
export function filterOwnerCustomers(customers:Customer[],query:string){
 const q=query.trim().toLowerCase(),digits=q.replace(/\D/g,"");
 return customers.filter(c=>[c.display_name,c.company,c.email,c.phone].some(v=>v?.toLowerCase().includes(q))||digits.length>=4&&q.replace(/[\d\s+()\-]/g,"")===""&&c.phone?.replace(/\D/g,"").includes(digits));
}
export function creditHistoryCommand(text:string):boolean{return /^(?:ช่วย)?\s*(?:สรุป|ตรวจ|เช็ก|เช็ค)\s*(?:ค่าใช้จ่าย|ยอด)?(?:การใช้\s*AI|ประวัติ(?:การใช้)?เครดิต|ค่าใช้จ่าย\s*AI)(?:ให้หน่อย|หน่อย|ค่ะ|ครับ)?\s*$/i.test(text.trim());}
export function creditHistorySummary(data:unknown){
 const d=data as {usage?:{feature:string;charged_microthb:string|number|null;status:string}[]};if(!Array.isArray(d?.usage))throw Error("อ่านประวัติเครดิตไม่ได้");
 const groups=new Map<string,{count:number;micro:number}>();
 for(const r of d.usage){if(r.status!=="settled"||r.charged_microthb===null)continue;const amount=Number(r.charged_microthb);if(!Number.isSafeInteger(amount)||amount<0)continue;const g=groups.get(r.feature)??{count:0,micro:0};g.count++;g.micro+=amount;groups.set(r.feature,g);}
 const cost=(x:number)=>new Intl.NumberFormat("th-TH",{minimumFractionDigits:2,maximumFractionDigits:6}).format(x/1e6);
 const names:Record<string,string>={chat_reply:"AI ตอบ Chat",chat_research:"AI ค้นข้อมูล",chat_draft:"AI ร่างคำตอบ",chat_summary:"AI สรุป Chat",owner_assistant:"AI ผู้ช่วย",image:"สร้างภาพ"};
 return "ประวัติการใช้ AI ล่าสุด "+d.usage.length+" รายการ (ไม่ใช่ยอดทั้งหมด)\n"+[...groups.entries()].map(([k,g])=>(names[k]??k)+": "+g.count+" รายการ · "+cost(g.micro)+" บาท").join("\n")+"\nรวมที่บันทึกต้นทุนแล้ว "+cost([...groups.values()].reduce((n,g)=>n+g.micro,0))+" บาท · รอตรวจสอบ "+d.usage.filter(r=>r.status==="review").length+" รายการ; ไม่รวมยอดกันวงเงิน";
}
export function catalogLinkCommand(text:string){return /^(?:ช่วย)?\s*(?:ขอ|ดู|คัดลอก|ส่งให้ดู)\s*ลิงก์(?:สินค้า|แค็?ต{1,2}าล็อก|ลูกค้า)(?:ให้หน่อย|หน่อย|ค่ะ|ครับ)?\s*$/i.test(text.trim());}
export function catalogSearchCommand(text:string):{view:"products"|"materials"|"decorations";query:string;open:boolean}|null{
 const q=text.trim().replace(/^(?:ช่วย|กรุณา)\s*/,"").replace(/\s*(?:ให้หน่อย|หน่อย|ค่ะ|ครับ|นะคะ)$/,"").trim();
 const m=q.match(/^(ค้นหา|เปิด)\s*(สินค้า|วัตถุดิบ|งานตกแต่ง)\s*(?:รหัส|ชื่อ)?\s*[:：]?\s*(.{1,200})$/);
 if(!m)return null;return {view:m[2]==="สินค้า"?"products":m[2]==="วัตถุดิบ"?"materials":"decorations",query:m[3].trim(),open:m[1]==="เปิด"};
}
