"use client";
import {prepareBusinessLogo} from "@/lib/business-logo-client";
import type {CatalogImage} from "@/lib/catalog-media";
export async function uploadCatalogImage(file:File):Promise<CatalogImage>{
 const p=await prepareBusinessLogo(file,true),body=new FormData();body.set("originalMime",p.original.type);body.set("small",p.small,"small.webp");body.set("display",p.display,"display.webp");if(p.line)body.set("line",p.line,"line.jpg");body.set("width",String(p.width));body.set("height",String(p.height));
 const r=await fetch("/api/admin/business-catalog-image?template=make-to-order",{method:"POST",body}),d=await r.json();if(!r.ok||!d.asset)throw Error(d.error||"อัปโหลดรูปไม่ได้");return d.asset;
}
export async function sampleCatalogColors(file:File):Promise<string[]>{
 if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>5*1024*1024)throw Error("กรุณาเลือกรูป PNG JPG หรือ WebP ไม่เกิน 5 MB");
 const url=URL.createObjectURL(file);
 try{const img=new Image();await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(Error("อ่านรูปไม่ได้"));img.src=url;});
 const c=document.createElement("canvas");c.width=64;c.height=64;const ctx=c.getContext("2d");if(!ctx)throw Error("ไม่สามารถอ่านสีบนอุปกรณ์นี้");
 ctx.drawImage(img,0,0,64,64);const data=ctx.getImageData(0,0,64,64).data;const buckets=new Map<string,{count:number;r:number;g:number;b:number}>();
 for(let i=0;i<data.length;i+=4){if(data[i+3]<200)continue;const [r,g,b]=[data[i],data[i+1],data[i+2]];const key=[r,g,b].map(n=>Math.floor(n/32)).join(",");const v=buckets.get(key)??{count:0,r:0,g:0,b:0};v.count++;v.r+=r;v.g+=g;v.b+=b;buckets.set(key,v);}
 return [...buckets.values()].sort((a,b)=>b.count-a.count).slice(0,8).map(v=>"#"+[v.r,v.g,v.b].map(n=>Math.round(n/v.count).toString(16).padStart(2,"0")).join("").toUpperCase());
 }finally{URL.revokeObjectURL(url);}
}
