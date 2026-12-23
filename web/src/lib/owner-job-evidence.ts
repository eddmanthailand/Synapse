export const jobEvidenceBucket="business-sandbox-job-evidence";
export const maxEvidenceFile=10_000_000;
export type EvidenceFile={id:string;name:string;content_type:string;bytes:number};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function evidenceObjectPath(owner:string,job:string,file:string){if(![owner,job,file].every(v=>uuid.test(v)))throw Error("รหัสไฟล์ไม่ถูกต้อง");return [owner,job,file].join("/");}
export function evidenceDownloadHref(job:string,file:string){return "/api/admin/owner-jobs/evidence?"+new URLSearchParams({job,file}).toString();}
export async function inspectEvidenceFile(file:File):Promise<Omit<EvidenceFile,"id">>{
 if(!file.size||file.size>maxEvidenceFile)throw Error("ไฟล์หลักฐานต้องมีขนาดไม่เกิน 10 MB");
 const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const starts=(sig:number[],offset=0)=>sig.every((b,i)=>bytes[i+offset]===b);
 const detected=starts([0x25,0x50,0x44,0x46,0x2d])?"application/pdf":starts([0xff,0xd8,0xff])?"image/jpeg":starts([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])?"image/png":starts([0x52,0x49,0x46,0x46])&&starts([0x57,0x45,0x42,0x50],8)?"image/webp":null;
 if(!detected||file.type!==detected)throw Error("รองรับไฟล์ PDF, JPG, PNG และ WebP ที่ถูกต้องเท่านั้น");
 const name=file.name.replace(/[\x00-\x1f\x7f/\\]/g,"_").trim().slice(0,200)||"หลักฐาน";
 return {name,content_type:detected,bytes:file.size};
}
