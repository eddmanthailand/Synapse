export type CatalogPresentation={heroEyebrow:string;heroTitle:string;heroSummary:string;heroNote:string;collectionEyebrow:string;collectionTitle:string;footerNote:string};
export const presentationFields=[
 {key:"heroEyebrow",label:"ข้อความสั้นเหนือหัวเรื่อง",limit:100},
 {key:"heroTitle",label:"หัวเรื่องหลัก (พาดหัว)",limit:180},
 {key:"heroSummary",label:"ข้อความแนะนำร้านใต้หัวเรื่อง",limit:700},
 {key:"heroNote",label:"คำแนะนำหรือข้อความประกอบ",limit:350},
 {key:"collectionEyebrow",label:"ข้อความเหนือส่วนรายการสินค้า",limit:100},
 {key:"collectionTitle",label:"หัวเรื่องส่วนรายการสินค้า",limit:120},
 {key:"footerNote",label:"ข้อความท้ายแค็ตตาล็อก",limit:300},
] as const;
export function defaultPresentation(profile:Record<string,string>={}):CatalogPresentation{return {heroEyebrow:"YOUR IDEA, MADE YOUR WAY",heroTitle:"เลือกแบบที่ใช่\nปรับให้เป็นของคุณ",heroSummary:profile.type?.trim()||"เลือกแบบสินค้าและรายละเอียดเพื่อขอใบเสนอราคา",heroNote:"เลือกสินค้าและสเปกที่สนใจ เพื่อให้ร้านประเมินราคาตามโจทย์ของคุณ",collectionEyebrow:"OUR COLLECTION",collectionTitle:"เลือกสินค้า",footerNote:"รับงานตามสเปกและความต้องการของลูกค้า"};}
export function validateCatalogPresentation(input:unknown):input is CatalogPresentation{
 if(!input||typeof input!=="object"||Array.isArray(input))return false;
 const v=input as Record<string,unknown>;
 return Object.keys(v).length===presentationFields.length&&presentationFields.every(f=>typeof v[f.key]==="string"&&(v[f.key] as string).length<=f.limit)&&!!(v.heroTitle as string).trim()&&!!(v.collectionTitle as string).trim();
}
