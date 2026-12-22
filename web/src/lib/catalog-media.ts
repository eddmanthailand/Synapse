import { isLogoId,isLogoMime,validLogoDimensions,type LogoAsset } from "@/lib/business-logo";
export const catalogImageBucket="business-sandbox-catalog-images";
export type CatalogImage=LogoAsset;
export type ColorHex=Record<string,string>;
export const colorPalette=[
 ["ขาว","#FFFFFF"],["ดำ","#171717"],["เทา","#808080"],["เทาอ่อน","#D3D3D3"],["ครีม","#F3E4C5"],["ธรรมชาติ","#DFD3B7"],
 ["เบจ","#D6BA91"],["น้ำตาล","#885839"],["แดง","#D93636"],["ชมพู","#E99BB5"],["ส้ม","#EF852C"],["เหลือง","#F0CF39"],
 ["เขียว","#3C8855"],["เขียวมะกอก","#78814C"],["มิ้นต์","#B7E2CF"],["ฟ้า","#8DCDE9"],["น้ำเงิน","#3265B0"],["กรมท่า","#263B62"],
 ["ม่วง","#7954A2"],["ลาเวนเดอร์","#C7B5E2"],["เบอร์กันดี","#7A2D48"],["ทอง","#BE9A48"],["เงิน","#B8BFC4"],["เขียวอมฟ้า","#388C8B"]
] as const;
export const validHex=(value:unknown):value is string=>typeof value==="string"&&/^#[0-9a-fA-F]{6}$/.test(value);
export function hexForColor(name:string,hexes?:ColorHex):string|undefined{
 return hexes&&Object.hasOwn(hexes,name)?hexes[name]:colorPalette.find(([label])=>label===name)?.[1];
}
export function validCatalogImages(input:unknown):input is CatalogImage[]{
 return Array.isArray(input)&&input.length<=3&&input.every(x=>x&&typeof x==="object"&&isLogoId(x.id)&&isLogoMime(x.originalMime)&&validLogoDimensions(x.width,x.height)&&(x.lineReady===undefined||typeof x.lineReady==="boolean"))&&new Set(input.map(x=>x.id)).size===input.length;
}
export function validColorHexes(input:unknown,colors:string[]):boolean{
 if(input===undefined)return true;
 if(!input||typeof input!=="object"||Array.isArray(input))return false;
 return Object.entries(input).every(([name,hex])=>colors.includes(name)&&validHex(hex));
}
export function catalogImageUrl(id:string,variant:"small"|"display"="small"){return "/api/admin/business-catalog-image?template=make-to-order&id="+encodeURIComponent(id)+"&variant="+variant;}
