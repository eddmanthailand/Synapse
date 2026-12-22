"use client";
import {useConfirmAction} from "@/components/confirm-action";
import { useEffect,useRef,useState } from "react";
import { prepareBusinessLogo } from "@/lib/business-logo-client";
import { logoMimeTypes } from "@/lib/business-logo";
import { catalogImageUrl,colorPalette,hexForColor,validHex,type CatalogImage,type ColorHex } from "@/lib/catalog-media";
export function CatalogImagesField({images,onChange,onBusy}:{images:CatalogImage[];onChange:(images:CatalogImage[])=>void;onBusy:(busy:boolean)=>void}){
 const confirm=useConfirmAction();
 const [busy,setBusy]=useState(false),[error,setError]=useState("");const input=useRef<HTMLInputElement>(null);
 async function upload(files:FileList|null){
  if(!files?.length)return;if(images.length+files.length>3){setError("เพิ่มได้สูงสุด 3 ภาพต่อรายการ");return;}
  setBusy(true);onBusy(true);setError("");const next=[...images];
  try{for(const file of Array.from(files)){const p=await prepareBusinessLogo(file,true),body=new FormData();
    body.set("original",p.original);body.set("small",p.small,"small.webp");body.set("display",p.display,"display.webp");if(p.line)body.set("line",p.line,"line.jpg");body.set("width",String(p.width));body.set("height",String(p.height));
    const res=await fetch("/api/admin/business-catalog-image?template=make-to-order",{method:"POST",body});const result=await res.json();if(!res.ok)throw Error(result.error);next.push(result.asset);
   }}catch(e){setError(e instanceof Error?e.message:"อัปโหลดไม่สำเร็จ")}finally{onChange(next);setBusy(false);onBusy(false);if(input.current)input.current.value="";}
 }
 return <div className="catalog-image-field"><div className="catalog-panel-title"><div><strong>รูปภาพ · {images.length}/3</strong><p>ภาพแรกเป็นปก สามารถเลือกภาพปกใหม่ได้</p></div><input ref={input} hidden type="file" multiple accept={logoMimeTypes.join(",")} onChange={e=>void upload(e.target.files)}/><button className="pin-secondary" disabled={busy||images.length===3} onClick={()=>input.current?.click()}>{busy?"กำลังเตรียมภาพ…":"+ เพิ่มรูป"}</button></div><div className="catalog-image-grid">{images.map((asset,index)=><div key={asset.id} className="catalog-image-card">
 {/* eslint-disable-next-line @next/next/no-img-element -- authenticated private asset */}
 <img src={catalogImageUrl(asset.id,"display")} alt={`รูปที่ ${index+1}`}/><div>{index===0?<span className="catalog-pill">ภาพปก</span>:<button type="button" className="pin-secondary" disabled={busy} onClick={()=>onChange([asset,...images.filter(x=>x.id!==asset.id)])}>เป็นภาพปก</button>}<button type="button" className="pin-clear" disabled={busy} onClick={()=>confirm("เอารูปที่ "+(index+1)+" ออกจากรายการนี้หรือไม่?",()=>onChange(images.filter(x=>x.id!==asset.id)))}>เอาออก</button></div></div>)}</div>{error&&<p role="status" className="pin-error">{error}</p>}<small>PNG · JPG · WebP · SVG สูงสุด 5 MB ต่อไฟล์; เตรียม WebP สำหรับแสดงผล</small></div>
}

export function CatalogColorField({label,targetName,colors,hexes,onChange}:{label:string;targetName?:string;colors:string[];hexes:ColorHex;onChange:(colors:string[],hexes:ColorHex)=>void}){
 const confirm=useConfirmAction();
 const [draft,setDraft]=useState(""),[hex,setHex]=useState("#0D6B56"),[expanded,setExpanded]=useState(false),[suggested,setSuggested]=useState<string[]>([]),[error,setError]=useState("");
 const [assistantOpen,setAssistantOpen]=useState(false),[sampling,setSampling]=useState(false),[fileName,setFileName]=useState(""),[preview,setPreview]=useState(""),[chosen,setChosen]=useState<Record<string,string>>({});
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview]);
 useEffect(()=>{
  if(!assistantOpen)return;
  window.dispatchEvent(new CustomEvent("owner-color-helper",{detail:true}));
  const close=()=>setAssistantOpen(false);window.addEventListener("owner-color-helper-close",close);
  return()=>{window.removeEventListener("owner-color-helper-close",close);window.dispatchEvent(new CustomEvent("owner-color-helper",{detail:false}));};
 },[assistantOpen]);
 function applySuggested(){
  const values=Object.entries(chosen).map(([code,name])=>[code,name.trim()] as const);
  if(!values.length||values.some(([,name])=>!name)||new Set(values.map(([,name])=>name)).size!==values.length){setError("ระบุชื่อสีที่เลือกให้ครบและไม่ซ้ำกัน");return;}
  if(values.some(([code,name])=>colors.includes(name)&&hexForColor(name,hexes)?.toUpperCase()!==code.toUpperCase())){setError("ชื่อสีมีอยู่แล้วและรหัสสีต่างกัน กรุณาตั้งชื่อใหม่");return;}
  const nextColors=Array.from(new Set([...colors,...values.map(([,name])=>name)]));
  if(nextColors.length>40){setError("เพิ่มได้สูงสุด 40 สี");return;}
  onChange(nextColors,{...hexes,...Object.fromEntries(values.map(([code,name])=>[name,code]))});setChosen({});setError("");setAssistantOpen(false);
 }
 const add=(name:string,code:string)=>{const cleaned=name.trim();if(!cleaned||!validHex(code)||(!colors.includes(cleaned)&&colors.length>=40))return;onChange(Array.from(new Set([...colors,cleaned])),{...hexes,[cleaned]:code.toUpperCase()});};
 async function sample(file:File|undefined){
  if(!file)return;setError("");setSuggested([]);setChosen({});setSampling(true);setFileName(file.name);setPreview("");const url=URL.createObjectURL(file);
  try{if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>5*1024*1024)throw Error("กรุณาเลือกรูป PNG JPG หรือ WebP ไม่เกิน 5 MB");
    const img=new Image();await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(Error("อ่านรูปไม่ได้"));img.src=url});
    const c=document.createElement("canvas");c.width=64;c.height=64;const ctx=c.getContext("2d");if(!ctx)throw Error("ไม่สามารถอ่านสีบนอุปกรณ์นี้");
    ctx.drawImage(img,0,0,64,64);const data=ctx.getImageData(0,0,64,64).data;const buckets=new Map<string,{count:number;r:number;g:number;b:number}>();
    for(let i=0;i<data.length;i+=4){if(data[i+3]<200)continue;const [r,g,b]=[data[i],data[i+1],data[i+2]];const key=[r,g,b].map(n=>Math.floor(n/32)).join(",");const v=buckets.get(key)??{count:0,r:0,g:0,b:0};v.count++;v.r+=r;v.g+=g;v.b+=b;buckets.set(key,v)}
    const suggestions=[...buckets.values()].sort((a,b)=>b.count-a.count).slice(0,8).map(v=>"#"+[v.r,v.g,v.b].map(n=>Math.round(n/v.count).toString(16).padStart(2,"0")).join("").toUpperCase());setSuggested(suggestions);setPreview(URL.createObjectURL(file));
  }catch(e){setError(e instanceof Error?e.message:"อ่านสีไม่ได้")}finally{URL.revokeObjectURL(url);setSampling(false);if(input.current)input.current.value=""}
 }
 return <div className="catalog-field catalog-color-field"><div className="catalog-panel-title"><strong>{label}</strong><button type="button" className="pin-secondary" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?"ปิดตารางสี":"เลือกจากตารางสี"}</button></div><div className="catalog-chips">{colors.map(color=><span key={color}>{hexForColor(color,hexes)&&<i className="catalog-color-dot" style={{background:hexForColor(color,hexes)}}/>}{color}<button type="button" aria-label={"ลบสี "+color} onClick={()=>confirm("ลบสี "+color+" ออกจากตัวเลือกของรายการนี้หรือไม่?",()=>{const next={...hexes};delete next[color];onChange(colors.filter(x=>x!==color),next)})}>×</button></span>)}</div>
 {expanded&&<div className="catalog-palette">{colorPalette.map(([name,code])=><button type="button" key={name} aria-pressed={colors.includes(name)} title={name+" "+code} onClick={()=>add(name,code)}><i style={{background:code}}/>{name}</button>)}</div>}
 <div className="catalog-custom-color"><label><span>ชื่อสีของร้าน</span><input value={draft} placeholder="เช่น เขียวใบชา" onChange={e=>setDraft(e.target.value)}/></label><label><span>รหัส HEX</span><input type="text" value={hex} onChange={e=>setHex(e.target.value)} /></label><input type="color" aria-label="เลือกสีเฉพาะ" value={validHex(hex)?hex:"#000000"} onChange={e=>setHex(e.target.value)}/><button className="pin-secondary" disabled={!draft.trim()||!validHex(hex)} onClick={()=>{add(draft,hex);setDraft("")}}>+ เพิ่มสี</button></div>
 <button type="button" className="pin-secondary" aria-expanded={assistantOpen} onClick={()=>{setAssistantOpen(true);setError("");}}>ให้ AI ผู้ช่วยดึงสีจากรูป</button>
 {assistantOpen&&<aside className="catalog-color-assistant" role="dialog" aria-label="AI ผู้ช่วยดึงสีจากรูป"><header><div><strong>AI ผู้ช่วย</strong><small>ช่วยกำหนดสี · {targetName||label}</small></div><button type="button" className="pin-secondary" onClick={()=>setAssistantOpen(false)} aria-label="ปิด AI ผู้ช่วย">ปิด</button></header>
 <div className="color-assistant-messages"><p className="color-assistant-bubble">ส่งภาพสินค้าหรือแผ่นตัวอย่างสีที่ต้องการเข้ามาได้เลยค่ะ จะเสนอสีจากภาพให้เลือกและตั้งชื่อก่อนเพิ่มไปยังรายการนี้</p>
 {fileName&&<div className="color-assistant-upload">{preview&&(
 // eslint-disable-next-line @next/next/no-img-element -- local image preview, URL revoked on change/unmount
 <img src={preview} alt="ภาพที่ส่งให้ผู้ช่วย"/>
 )}<span>{fileName}</span></div>}
 {sampling&&<p role="status" className="color-assistant-bubble">กำลังอ่านสีจากภาพ…</p>}
 {suggested.length>0&&<><p className="color-assistant-bubble">เจอสีเด่นเบื้องต้นค่ะ เลือกสีที่เป็นสีวัสดุจริงและตั้งชื่อให้ตรงกับร้านของคุณ (พื้นหลังหรือเงาอาจปนมา)</p><div className="catalog-palette">{suggested.map(code=><button type="button" key={code} aria-pressed={Object.hasOwn(chosen,code)} onClick={()=>setChosen(current=>{const next={...current};if(Object.hasOwn(next,code))delete next[code];else next[code]=code;return next;})}><i style={{background:code}}/>{code}</button>)}</div>{Object.entries(chosen).map(([code,name])=><label className="profile-field" key={code}><span>ชื่อสี {code}</span><input value={name} onChange={e=>setChosen(current=>({...current,[code]:e.target.value}))}/></label>)}<button type="button" className="pin-primary" disabled={!Object.keys(chosen).length||sampling} onClick={applySuggested}>ยืนยันเพิ่ม {Object.keys(chosen).length} สีเข้าฟอร์ม</button></>}
 {error&&<p className="pin-error" role="alert">{error}</p>}</div>
 <footer><input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>void sample(e.target.files?.[0])}/><button className="pin-secondary" disabled={sampling} onClick={()=>input.current?.click()}>แนบภาพในแชท</button><small>พื้นที่ทดสอบ: อ่านสีจากรูปในเบราว์เซอร์ ยังไม่เรียกโมเดลหรือคิด AI Credit</small></footer></aside>}<small>สีเป็นค่าอ้างอิงบนหน้าจอ ควรตรวจเทียบสีผ้าจริงก่อนเสนอให้ลูกค้า</small></div>
}
