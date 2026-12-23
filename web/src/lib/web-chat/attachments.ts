export const webChatFileBucket="business-sandbox-web-chat-files";
export const maxFileSize=4_000_000,maxTotalSize=6_000_000,maxFiles=3;
export const acceptedFileTypes=["application/pdf","image/png","image/jpeg"] as const;
export type Attachment={id:string;message_id:string;name:string;mime:string;size:number};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function filePath(owner:string,customer:string,message:string,id:string){
 if(![owner,customer,message,id].every(v=>uuid.test(v)))throw Error("invalid path");
 return [owner,customer,message,id].join("/");
}
export function allowedMime(bytes:Uint8Array,mime:string){
 const starts=(expected:number[])=>expected.every((b,i)=>bytes[i]===b);
 if(mime==="application/pdf")return starts([37,80,68,70,45])&&bytes.length>=8;
 if(mime==="image/png")return starts([137,80,78,71,13,10,26,10])&&bytes.length>=24&&bytes[12]===73&&bytes[13]===72&&bytes[14]===68&&bytes[15]===82;
 if(mime==="image/jpeg")return starts([255,216,255])&&bytes.length>=8&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217;
 return false;
}
export function safeName(name:string){return name.replace(/[\u0000-\u001f\u007f/\\]/g,"_").slice(0,180).trim()||"attachment";}
export function fileDownload(data:Blob,name:string){
 return new Response(data,{headers:{"Cache-Control":"private,no-store","Content-Type":"application/octet-stream","Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(name).replace(/['()*]/g,c=>"%"+c.charCodeAt(0).toString(16)),"X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'"}});
}
// Only small single images can be forwarded to the configured vision model.
export function visionEligible(bytes:Uint8Array,mime:string){
 if(bytes.length>240_000||!allowedMime(bytes,mime)||mime==="application/pdf")return false;
 let width=0,height=0;
 if(mime==="image/png"){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  width=view.getUint32(16);height=view.getUint32(20);
 }else{
  let i=2;
  while(i+4<bytes.length){
   if(bytes[i++]!==255)return false;
   while(bytes[i]===255)i++;
   const marker=bytes[i++];if(marker===0xda||marker===0xd9)return false;
   const length=(bytes[i]<<8)|bytes[i+1];if(length<2||i+length>bytes.length)return false;
   if([0xc0,0xc1,0xc2].includes(marker)){if(length<8)return false;height=(bytes[i+3]<<8)|bytes[i+4];width=(bytes[i+5]<<8)|bytes[i+6];break;}
   i+=length;
  }
 }
 return width>0&&height>0&&width<=768&&height<=768;
}
