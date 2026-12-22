import { isLogoMime, logoError, logoSizeFor, logoSizes, matchesLogoMagic, maxLogoBytes, validLogoDimensions, type PreparedLogo } from "@/lib/business-logo";

function raster(input: HTMLImageElement, width: number, height: number, max: number, format:"image/webp"|"image/jpeg"="image/webp") {
  const size = logoSizeFor(width, height, max);
  const canvas = document.createElement("canvas");
  canvas.width = size.width; canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error(logoError);
  if(format==="image/jpeg"){context.fillStyle="#ffffff";context.fillRect(0,0,size.width,size.height);}
  context.drawImage(input, 0, 0, size.width, size.height);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
    if (blob?.type === format && blob.size <= maxLogoBytes) resolve(blob);
    else reject(new Error("อุปกรณ์นี้ยังไม่สามารถสร้างไฟล์ภาพได้"));
  }, format, format==="image/jpeg"?0.85:0.92));
}

export async function prepareBusinessLogo(file: File, includeLineImage=false): Promise<PreparedLogo> {
  if (!isLogoMime(file.type) || !file.size || file.size > maxLogoBytes || !matchesLogoMagic(new Uint8Array(await file.arrayBuffer()),file.type)) throw new Error(logoError);
  if (file.type === "image/svg+xml") {
    const svg = new DOMParser().parseFromString(await file.text(), "image/svg+xml");
    if (svg.documentElement.localName !== "svg" || svg.querySelector("parsererror,script,foreignObject,iframe,object,embed")) throw new Error(logoError);
    // Only local fragment references. No active attributes or externally loaded styles.
    for (const element of Array.from(svg.querySelectorAll("*"))) {
      for (const attribute of Array.from(element.attributes)) {
        if (/^on/i.test(attribute.name) || (/(?:^|:)href$|^src$/i.test(attribute.name) && !attribute.value.startsWith("#")) || /url\(\s*['"]?(?!#)/i.test(attribute.value)) throw new Error("SVG มีการอ้างอิงภายนอกที่ไม่รองรับ");
      }
    }
    if (svg.querySelector("style")) throw new Error("กรุณาใช้ SVG ที่รวมรูปทรงและสีไว้ในไฟล์โดยไม่ใช้ stylesheet");
  }
  const url=URL.createObjectURL(file);
  try {
    const image=new Image();
    await new Promise<void>((resolve,reject)=>{ image.onload=()=>resolve(); image.onerror=()=>reject(new Error(logoError)); image.src=url; });
    const width=image.naturalWidth, height=image.naturalHeight;
    if (!validLogoDimensions(width,height)) throw new Error("ขนาดรูปใหญ่เกินกำหนด");
    const [small,display]=await Promise.all([raster(image,width,height,logoSizes.small),raster(image,width,height,logoSizes.display)]);
    const line=includeLineImage?await raster(image,width,height,960,"image/jpeg"):undefined;
    return { original:file, small, display, width, height, line };
  } finally { URL.revokeObjectURL(url); }
}
