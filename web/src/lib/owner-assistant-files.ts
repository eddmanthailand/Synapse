"use client";
export type OwnerAttachment={kind:"text";name:string;text:string}|{kind:"image";name:string;data:string};
export const attachmentAccept="image/jpeg,image/png,image/webp,.txt,.csv,.tsv,.md,.json,.pdf,.docx,.xlsx";
const MAX=8000;
const textResult=(name:string,text:string):OwnerAttachment=>{
 const clean=text.trim();if(!clean)throw Error("ไฟล์ไม่มีข้อความที่อ่านได้ กรุณาใช้รูปหรือไฟล์ข้อความ");
 if(clean.length>MAX)throw Error("เอกสารยาวเกิน 8,000 ตัวอักษร กรุณาแบ่งไฟล์");
 return {kind:"text",name,text:clean};
};
const xml=(s:string)=>{const doc=new DOMParser().parseFromString(s,"application/xml");if(doc.querySelector("parsererror"))throw Error("ไฟล์เอกสารไม่ถูกต้อง");return doc;};
const nodes=(doc:Document|Element,name:string)=>Array.from(doc.getElementsByTagNameNS("*",name));
async function office(file:File){
 const {unzipSync,strFromU8}=await import("fflate");
 let size=0;
 const parts=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>{
  const needed=/^word\/document\.xml$|^xl\/(?:sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(f.name);
  if(needed){size+=f.originalSize;if(size>1_000_000)throw Error("เอกสาร Office ใหญ่เกินกำหนด");}return needed;
 }});
 if(/\.docx$/i.test(file.name)){
  const raw=parts["word/document.xml"];if(!raw)throw Error("ไม่พบข้อความใน Word");
  return nodes(xml(strFromU8(raw)),"p").map(p=>nodes(p,"t").map(t=>t.textContent).join("")).join("\n");
 }
 const shared=parts["xl/sharedStrings.xml"]?nodes(xml(strFromU8(parts["xl/sharedStrings.xml"])),"si").map(n=>nodes(n,"t").map(t=>t.textContent).join("")):[];
 return Object.keys(parts).filter(k=>/worksheets\/sheet\d+\.xml$/.test(k)).sort().map(k=>{
  const rows=nodes(xml(strFromU8(parts[k])),"row").map(r=>nodes(r,"c").map(c=>{const v=nodes(c,"v")[0]?.textContent??"";return (c.getAttribute("r")??"")+": "+(c.getAttribute("t")==="s"?shared[Number(v)]??"":c.getAttribute("t")==="inlineStr"?nodes(c,"t").map(t=>t.textContent).join(""):v);}).join(" | "));
  return k.split("/").pop()+"\n"+rows.join("\n");
 }).join("\n\n");
}
export async function prepareOwnerAttachment(file:File):Promise<OwnerAttachment>{
 if(!file.size||file.size>5*1024*1024)throw Error("รองรับไฟล์ไม่เกิน 5 MB ต่อไฟล์");
 if(file.name.length>180)throw Error("ชื่อไฟล์ยาวเกินกำหนด");
 if(["image/jpeg","image/png","image/webp"].includes(file.type)){
  const bitmap=await createImageBitmap(file);try{const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext("2d");if(!ctx)throw Error("อ่านรูปไม่สำเร็จ");ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);let data=canvas.toDataURL("image/webp",.9);if(data.length>320000)data=canvas.toDataURL("image/webp",.72);if(!data.startsWith("data:image/webp")||data.length>320000)throw Error("รูปซับซ้อนเกินไป กรุณาลดขนาด");return {kind:"image",name:file.name,data};}finally{bitmap.close();}
 }
 if(/\.(txt|csv|tsv|md|json)$/i.test(file.name))return textResult(file.name,await file.text());
 if(/\.(docx|xlsx)$/i.test(file.name))return textResult(file.name,await office(file));
 if(/\.pdf$/i.test(file.name)){
  const pdfjs=await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc=new URL("pdfjs-dist/build/pdf.worker.min.mjs",import.meta.url).toString();
  const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())});
  try{const doc=await task.promise;if(doc.numPages>10)throw Error("PDF เกิน 10 หน้า กรุณาแบ่งเอกสาร");let text="";
   for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i),content=await page.getTextContent();text+="\nหน้า "+i+"\n"+content.items.map(item=>"str" in item?item.str:"").join(" ");if(text.length>MAX)throw Error("เอกสารยาวเกินกำหนด");}
   if(!text.replace(/หน้า\s*\d+/g,"").trim())throw Error("PDF เป็นภาพสแกน กรุณาแนบภาพแทน");return textResult(file.name,text);
  }finally{await task.destroy();}
 }
 throw Error("ชนิดไฟล์ไม่รองรับ");
}
