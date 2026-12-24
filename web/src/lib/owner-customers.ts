export type CustomerInput = {display_name:string; phone:string|null; email:string|null; company:string|null; notes:string|null};
export type Customer = CustomerInput & {id:string; created_at?:string};
export type ImportRow = {index:number; customer:CustomerInput; status:"new"|"existing"|"review"; matches:string[]; reason:string};
export const customerImportGuide = 'Customer import action {kind:"customer_import",rows:[{display_name,phone?,email?,company?,notes?}]} (1–100 rows). Extract only explicit customer fields from owner message or attachments, preserve original values, never guess, never merge, never include unrelated data. Submit to server preview, show duplicates/ambiguous matches and ask owner to confirm selected new rows. Existing entries never overwritten. Customer create uses the same preview path with one row.';
const clean=(v:unknown,max:number):string|null=>{
 if(v===undefined||v===null||v==="")return null;
 if(typeof v!=="string"||v.length>max)throw Error("ข้อมูลลูกค้าไม่ถูกต้องหรือยาวเกินกำหนด");
 return v.normalize("NFC").trim()||null;
};
export const customerKey=(v:string|null)=>v?.normalize("NFKC").toLowerCase().trim().replace(/\s+/g," ")||"";
export const phoneKey=(v:string|null)=>{
 let n=(v||"").replace(/\D/g,"");
 if(n.startsWith("0066"))n="0"+n.slice(4);else if(n.startsWith("66")&&n.length>=10)n="0"+n.slice(2);
 return n;
};
export function validateCustomers(raw:unknown):CustomerInput[]{
 if(!Array.isArray(raw)||raw.length<1||raw.length>100)throw Error("รองรับครั้งละ 1–100 รายการ");
 return raw.map(row=>{
  if(!row||typeof row!=="object"||Array.isArray(row))throw Error("ข้อมูลลูกค้าไม่ถูกต้อง");
  const r=row as Record<string,unknown>,display_name=clean(r.display_name,200),phone=clean(r.phone,100),email=clean(r.email,254),company=clean(r.company,200),notes=clean(r.notes,1000);
  if(!display_name)throw Error("กรุณาระบุชื่อลูกค้า");
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error("อีเมลไม่ถูกต้อง");
  if(phone&&(!/^[+\d().\s-]+$/.test(phone)||phoneKey(phone).length<7||phoneKey(phone).length>15))throw Error("เบอร์โทรไม่ถูกต้อง");
  return {display_name,phone,email,company,notes};
 });
}
function compare(a:CustomerInput,b:CustomerInput){
 const eq=(x:string,y:string)=>!!x&&x===y;
 const strong=eq(phoneKey(a.phone),phoneKey(b.phone))||eq(customerKey(a.email),customerKey(b.email));
 const conflict=!!(a.phone&&b.phone&&phoneKey(a.phone)!==phoneKey(b.phone))||!!(a.email&&b.email&&customerKey(a.email)!==customerKey(b.email));
 const weak=eq(customerKey(a.display_name),customerKey(b.display_name))||eq(customerKey(a.company),customerKey(b.company));
 return {strong,weak,conflict};
}
export function previewCustomers(rows:CustomerInput[],existing:Customer[]):ImportRow[]{
 return rows.map((customer,index)=>{
  const matches=existing.map(c=>({c,...compare(customer,c)})).filter(c=>c.strong||c.weak);
  const batch=rows.some((other,i)=>i!==index&&(()=>{const m=compare(customer,other);return m.strong||m.weak;})());
  const exact=matches.filter(m=>m.strong&&!m.conflict);
  const status=batch||matches.length>1||matches.some(m=>m.conflict)?"review":exact.length===1?"existing":matches.length?"review":"new";
  return {index,customer,status,matches:matches.map(m=>m.c.id),reason:batch?"พบข้อมูลใกล้เคียงในไฟล์เดียวกัน":status==="existing"?"พบเบอร์โทรหรืออีเมลตรงกับลูกค้าเดิม":status==="review"?"พบข้อมูลใกล้เคียง ต้องตรวจสอบแยกต่างหาก":"ไม่พบข้อมูลซ้ำ"};
 });
}
export const ownerCustomerPath="/api/admin/owner-customers";
