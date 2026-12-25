import { manufacturingTemplateId, type SandboxTemplateId } from "@/lib/business-template-sandbox";
export const logoBucket = "business-sandbox-logos";
export const maxLogoBytes = 5 * 1024 * 1024;
export const logoSizes = { small: 160, display: 960 } as const;
export const logoMimeTypes = ["image/png","image/jpeg","image/webp","image/svg+xml"] as const;
export type LogoMime = typeof logoMimeTypes[number];
export type LogoAsset = { id: string; originalMime: LogoMime; width: number; height: number; lineReady?:boolean };
export type PreparedLogo = { original: File; small: Blob; display: Blob; line?:Blob; width: number; height: number };
export const logoError = "กรุณาเลือกไฟล์โลโก้ PNG, JPG, WebP หรือ SVG ขนาดไม่เกิน 5 MB ที่สามารถอ่านได้";
export function isLogoMime(mime: string): mime is LogoMime { return (logoMimeTypes as readonly string[]).includes(mime); }
export function isLogoId(id: unknown): id is string { return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id); }
export function validLogoDimensions(width: number, height: number) { return Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0 && width <= 10000 && height <= 10000 && width * height <= 40_000_000; }
export function parseLogoAsset(value: unknown): LogoAsset | null {
  if (typeof value !== "string") return null;
  try {
    const item = JSON.parse(value) as LogoAsset;
    if (!item || !isLogoId(item.id) || !isLogoMime(item.originalMime) || !validLogoDimensions(item.width, item.height)) return null;
    return { id:item.id, originalMime:item.originalMime, width:item.width, height:item.height };
  } catch { return null; }
}
export function logoSizeFor(width: number, height: number, max: number) {
  if (!validLogoDimensions(width, height) || max <= 0) throw new Error(logoError);
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
export function logoVariantUrl(asset: LogoAsset, variant: keyof typeof logoSizes, template: SandboxTemplateId = manufacturingTemplateId) {
  return `/api/admin/business-logo?id=${encodeURIComponent(asset.id)}&variant=${variant}&template=${encodeURIComponent(template)}`;
}
export function matchesLogoMagic(bytes: Uint8Array, mime: LogoMime): boolean {
  const text = (start: number, end: number) => String.fromCharCode(...bytes.slice(start,end));
  if (mime === "image/png") return bytes.length >= 24 && [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
  if (mime === "image/jpeg") return bytes.length >= 4 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
  if (mime === "image/webp") return bytes.length >= 24 && text(0,4)==="RIFF" && text(8,12)==="WEBP";
  const source=new TextDecoder().decode(bytes);
  // Validate legacy input SVG; new uploads rasterize on the client and never store the original.
  return /^\s*(?:<\?xml[^>]*\?>\s*)?<svg(?:\s|>)/i.test(source) && !/<!DOCTYPE|<!ENTITY|<\s*(?:script|foreignObject|iframe|object|embed)\b|\son[a-z]+\s*=|(?:href|src)\s*=\s*["']\s*(?:https?:|\/\/|javascript:|data:)/i.test(source);
}

export function webpDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (!matchesLogoMagic(bytes,"image/webp") || bytes.length < 30) return null;
  const chunk=String.fromCharCode(...bytes.slice(12,16));
  if(chunk==="VP8X") return {width:1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16),height:1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16)};
  if(chunk==="VP8L" && bytes[20]===0x2f) return {width:1+bytes[21]+((bytes[22]&0x3f)<<8),height:1+((bytes[22]&0xc0)>>6)+(bytes[23]<<2)+((bytes[24]&0x0f)<<10)};
  if(chunk==="VP8 " && bytes[23]===0x9d && bytes[24]===0x01 && bytes[25]===0x2a) return {width:(bytes[26]+(bytes[27]<<8))&0x3fff,height:(bytes[28]+(bytes[29]<<8))&0x3fff};
  return null;
}


/** Legacy clients may send the original for validation; new clients only send MIME metadata and prepared variants. Never store the source. */
export async function preparedSourceMime(form:FormData):Promise<LogoMime|null>{
 const legacy=form.get("original"),declared=form.get("originalMime");
 if(legacy!==null){if(!(legacy instanceof File)||!isLogoMime(legacy.type)||!legacy.size||legacy.size>maxLogoBytes||!matchesLogoMagic(new Uint8Array(await legacy.arrayBuffer()),legacy.type))return null;if(declared!==null&&declared!==legacy.type)return null;return legacy.type;}
 return typeof declared==="string"&&isLogoMime(declared)?declared:null;
}
