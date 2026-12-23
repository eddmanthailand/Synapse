import type {CustomerInput} from "./owner-customers";
const columns:Record<string,keyof CustomerInput>={
 "name":"display_name","display_name":"display_name","customer":"display_name","customer name":"display_name","ชื่อ":"display_name","ชื่อลูกค้า":"display_name","ชื่อ-นามสกุล":"display_name","ชื่อ นามสกุล":"display_name","ชื่อบริษัท":"company","บริษัท":"company","company":"company","phone":"phone","tel":"phone","โทรศัพท์":"phone","เบอร์โทร":"phone","เบอร์โทรศัพท์":"phone","มือถือ":"phone","email":"email","อีเมล":"email","อีเมล์":"email","notes":"notes","note":"notes","หมายเหตุ":"notes"
};
function parseDelimited(text:string,separator:string):string[][]{
 const rows:string[][]=[];let row:string[]=[],v="",quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(c==='"'){if(quoted&&text[i+1]==='"'){v+='"';i++;}else quoted=!quoted;}
  else if(!quoted&&c===separator){row.push(v);v="";}
  else if(!quoted&&(c==="\n"||c==="\r")){row.push(v);rows.push(row);row=[];v="";if(c==="\r"&&text[i+1]==="\n")i++;}
  else v+=c;
 }
 if(quoted)throw Error("ไฟล์มีเครื่องหมายคำพูดไม่ครบ");
 row.push(v);rows.push(row);return rows.filter(r=>r.some(v=>v.trim()));
}
function parseXlsx(text:string):string[][]{
 const blocks=text.split(/^sheet\d+\.xml\s*$/m).filter(t=>t.trim());
 if(blocks.length!==1)throw Error("กรุณานำเข้าทีละแผ่นงาน");
 return blocks[0].trim().split(/\r?\n/).map(line=>{
  const cells:string[]=[];
  for(const match of line.matchAll(/(?:^| \| )([A-Z]+)\d+: (.*?)(?= \| [A-Z]+\d+: |$)/g)){
   let col=0;for(const c of match[1])col=col*26+c.charCodeAt(0)-64;
   if(col>200)throw Error("จำนวนคอลัมน์เกินกำหนด");
   cells[col-1]=match[2];
  }
  return cells;
 }).filter(r=>r.some(v=>v?.trim()));
}
export function extractTabularCustomers(name:string,text:string):Record<string,string>[]{
 const clean=text.replace(/^\uFEFF/,"");
 const rows=/\.xlsx$/i.test(name)?parseXlsx(clean):parseDelimited(clean,/\.tsv$/i.test(name)?"\t":",");
 if(rows.length<2)throw Error("ไม่พบรายการข้อมูล");
 const header=rows[0].map(x=>columns[(x||"").normalize("NFKC").trim().toLowerCase()]);
 if(!header.includes("display_name"))throw Error("ไม่พบหัวคอลัมน์ชื่อลูกค้า กรุณาใช้ AI ผู้ช่วยอ่านเอกสาร");
 const recognized=header.filter(Boolean);if(new Set(recognized).size!==recognized.length)throw Error("พบหัวคอลัมน์ซ้ำ กรุณาแก้ไขไฟล์ก่อน");
 return rows.slice(1).map(r=>Object.fromEntries(header.flatMap((col,i)=>col&&r[i]?.trim()?[[col,r[i].trim()]]:[])));
}
