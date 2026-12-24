"use client";
import {useMemo,useState} from "react";
import "./owner-staff-access-preview.css";

type Level="none"|"read"|"edit";
type MenuKey="profile"|"catalog"|"showcase"|"customers"|"jobs";
type Rights=Record<MenuKey,Level>;
const menus:{key:MenuKey;label:string;detail:string;read:string;edit:string}[]=[
 {key:"profile",label:"ข้อมูลธุรกิจ",detail:"ข้อมูลพื้นฐานและนโยบายร้าน",read:"ดูข้อมูลร้าน",edit:"แก้ข้อมูลและบันทึก"},
 {key:"catalog",label:"สินค้าและวัตถุดิบ",detail:"ไม่รวมต้นทุนภายใน",read:"ดูสินค้าและราคาขาย",edit:"เพิ่มและแก้รายการ"},
 {key:"showcase",label:"แค็ตตาล็อกสินค้า",detail:"ไม่รวมการเผยแพร่สาธารณะ",read:"ดูแค็ตตาล็อก",edit:"แก้เนื้อหาฉบับร่าง"},
 {key:"customers",label:"ลูกค้าและ Chat",detail:"ไม่รวมส่งแชตออกจริง",read:"ดูทะเบียนและบทสนทนา",edit:"แก้ข้อมูล / ร่างคำตอบ"},
 {key:"jobs",label:"จัดการงาน",detail:"ไม่รวมรับเงินหรือยืนยันยอด",read:"ดูจ็อบและขั้นตอน",edit:"สร้าง / แก้จ็อบและฟลว์"},
];
const emptyRights=():Rights=>({profile:"none",catalog:"none",showcase:"none",customers:"none",jobs:"none"});
const sample=[
 {name:"ผู้ช่วยหน้าร้าน A",email:"assistant-a@example.invalid",status:"pending",rights:{profile:"none",catalog:"read",showcase:"none",customers:"edit",jobs:"none"} as Rights},
 {name:"ผู้ช่วยฝ่ายผลิต B",email:"assistant-b@example.invalid",status:"active",rights:{profile:"none",catalog:"read",showcase:"none",customers:"none",jobs:"edit"} as Rights},
 {name:"ผู้ช่วยสำรอง C",email:"assistant-c@example.invalid",status:"revoked",rights:{profile:"none",catalog:"none",showcase:"none",customers:"none",jobs:"read"} as Rights}
] as const;
const statusText={pending:"รอตอบรับ",active:"ใช้งาน",revoked:"ยกเลิกสิทธิ์"} as const;
const levelText={none:"ไม่อนุญาต",read:"ดู",edit:"ดูและแก้ไข"} as const;
const validEmail=(s:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
export default function OwnerStaffAccessPreview(){
 const [name,setName]=useState(""),[email,setEmail]=useState(""),[rights,setRights]=useState<Rights>(emptyRights),[expiry,setExpiry]=useState("24"),[review,setReview]=useState(false),[selected,setSelected]=useState<number|null>(null),[filter,setFilter]=useState<"all"|"pending"|"active"|"revoked">("all");
 const granted=useMemo(()=>menus.filter(m=>rights[m.key]!=="none"),[rights]);
 const dirty=()=>setReview(false);
 const reset=()=>{setName("");setEmail("");setRights(emptyRights());setExpiry("24");setReview(false);setSelected(null)};
 const selectedSample=selected===null?null:sample[selected];
 const canReview=name.trim().length>0&&validEmail(email)&&granted.length>0;
 return <div className="staff-access-preview">
  <div className="staff-access-heading"><div><h2>ผู้ช่วย Owner</h2><p>จัดการสิทธิ์เข้าช่วยงานหลังบ้าน โดยไม่ต้องใช้บัญชี Owner ร่วมกัน</p></div><span className="staff-access-prototype">ต้นแบบ · ยังไม่เปิดใช้งาน</span></div>
  <div className="staff-access-warning" role="note"><strong>ยังไม่มีการสร้างบัญชีหรือให้สิทธิ์จริง</strong> หน้านี้ใช้ทดลองการจัดสิทธิ์และตรวจร่างคำเชิญเท่านั้น ข้อมูลตัวอย่างและการเลือกสิทธิ์ไม่ถูกส่งหรือบันทึก</div>
  <section className="staff-access-card">
   <h3>เตรียมคำเชิญผู้ช่วย</h3><p>ผู้ช่วยแต่ละคนใช้บัญชีของตนเอง โดยต้องยืนยันอีเมลให้ตรงกับผู้ได้รับเชิญ</p>
   <div className="staff-access-identity">
    <label>ชื่อที่แสดง<input value={name} maxLength={100} onChange={e=>{setName(e.target.value);dirty()}} placeholder="ชื่อผู้ช่วย"/></label>
    <label>อีเมลผู้รับคำเชิญ<input type="email" value={email} maxLength={254} onChange={e=>{setEmail(e.target.value);dirty()}} placeholder="name@example.com"/></label>
    <label>อายุคำเชิญ<select value={expiry} onChange={e=>{setExpiry(e.target.value);dirty()}}><option value="24">24 ชั่วโมง</option><option value="72">3 วัน</option><option value="168">7 วัน</option></select></label>
   </div>
   <div className="staff-access-permission-title"><div><h3>เลือกสิทธิ์แต่ละเมนู</h3><p>ไม่เลือก = ไม่มีสิทธิ์เข้าถึง · การแก้ไขรวมสิทธิ์ดู</p></div><button type="button" onClick={()=>{setRights(emptyRights());dirty()}}>ล้างสิทธิ์ที่เลือก</button></div>
   <div className="staff-access-permissions">
   {menus.map(m=><fieldset key={m.key} className="staff-access-permission"><legend>{m.label}</legend><p>{m.detail}</p><div className="staff-access-levels">{(["none","read","edit"] as Level[]).map(level=><label key={level} className={rights[m.key]===level?"is-selected":""}><input type="radio" name={"staff-access-"+m.key} checked={rights[m.key]===level} onChange={()=>{setRights(v=>({...v,[m.key]:level}));dirty()}}/><span>{levelText[level]}</span></label>)}</div><small>{rights[m.key]==="none"?"ซ่อนเมนูและปิด API":rights[m.key]==="read"?m.read:m.edit}</small></fieldset>)}
   </div>
   <div className="staff-access-locked"><strong>สิทธิ์ข้อมูลอ่อนไหว (แยกจากเมนู)</strong><span>ดูต้นทุนและกำไร: ไม่อนุญาต · หากเปิดใช้ในรุ่นถัดไป ต้องให้ Owner ยืนยันแยกเฉพาะสิทธิ์นี้ ไม่ติดมากับสิทธิ์สินค้า</span><strong>สงวนให้ Owner เท่านั้น</strong><span>พนักงานและสิทธิ์ / AI Credit / เผยแพร่แค็ตตาล็อก / ส่งข้อความจริง / ยืนยันรายรับ / ตั้งค่าระบบและช่องทางเชื่อมต่อ</span></div>
   <div className="staff-access-actions"><span>เลือก {granted.length} จาก {menus.length} เมนู</span><button type="button" onClick={reset}>ล้างร่าง</button><button type="button" className="owner-staff-primary" disabled={!canReview} onClick={()=>setReview(true)}>ตรวจร่างคำเชิญ</button></div>
   {review&&<div className="staff-access-review" role="status"><h3>ตรวจร่างก่อนเชิญ</h3><p><b>{name}</b> · {email} · หมดอายุ {expiry==="24"?"24 ชั่วโมง":expiry==="72"?"3 วัน":"7 วัน"}</p><ul>{granted.map(m=><li key={m.key}>{m.label}: <b>{levelText[rights[m.key]]}</b> · {rights[m.key]==="read"?m.read:m.edit}</li>)}</ul><p>เมื่อระบบเปิดใช้จริง Owner ต้องยืนยันอีกครั้งเพื่อสร้างลิงก์แบบใช้ได้ครั้งเดียวและยืนยันอีเมลผู้รับ</p><div className="staff-access-link"><code>ยังไม่มีลิงก์คำเชิญจริง</code><button type="button" disabled>คัดลอกลิงก์</button></div><button type="button" className="owner-staff-primary" disabled>ยืนยันสร้างลิงก์ (ยังไม่เปิดใช้งาน)</button></div>}
  </section>
  <section className="staff-access-card">
   <div className="staff-access-list-heading"><div><h3>สถานะผู้ช่วยและคำเชิญ</h3><p>3 ตัวอย่างจำลอง ไม่ใช่ผู้ใช้จริง</p></div><label>สถานะ<select value={filter} onChange={e=>{setFilter(e.target.value as typeof filter);setSelected(null)}}><option value="all">ทั้งหมด</option><option value="pending">รอตอบรับ</option><option value="active">ใช้งาน</option><option value="revoked">ยกเลิกสิทธิ์</option></select></label></div>
   <div className="staff-access-roster">{sample.map((person,i)=>filter!=="all"&&filter!==person.status?null:<div className="staff-access-person" key={person.email}><div><strong>{person.name}</strong><small>{person.email}</small><small>{menus.filter(m=>person.rights[m.key]!=="none").map(m=>m.label).join(" · ")}</small></div><span className={"staff-access-status "+person.status}>{statusText[person.status]}</span><button type="button" onClick={()=>setSelected(selected===i?null:i)}>{selected===i?"ปิดรายละเอียด":"ดูสิทธิ์"}</button></div>)}</div>
   {selectedSample&&<div className="staff-access-review"><h3>{selectedSample.name} · {statusText[selectedSample.status]}</h3><ul>{menus.map(m=><li key={m.key}>{m.label}: {levelText[selectedSample.rights[m.key]]}</li>)}</ul><p>ตัวอย่างการควบคุม: Owner เท่านั้นที่มีสิทธิ์แก้ไข ขยาย ลด หรือเพิกถอนสิทธิ์จริง</p><div className="staff-access-actions"><button type="button" disabled>แก้สิทธิ์ (ตัวอย่าง)</button><button type="button" disabled>{selectedSample.status==="pending"?"ยกเลิกคำเชิญ (ตัวอย่าง)":selectedSample.status==="active"?"เพิกถอนสิทธิ์ (ตัวอย่าง)":"สร้างคำเชิญใหม่ (ตัวอย่าง)"}</button></div></div>}
  </section>
 </div>
}
