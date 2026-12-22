import {defaultPresentation,type CatalogPresentation} from "@/lib/catalog-presentation";
import { type Catalog, type MaterialRole, availableCatalogMaterials, availableProductColors, materialDisplayName, sizeLabel, materialRoleLabels } from "@/lib/business-catalog";
import {hexForColor, type CatalogImage} from "@/lib/catalog-media";

export type CustomerColor={name:string;hex?:string};
export type CustomerMaterial={id:string;label:string;familyId:string;familyName:string;specName:string;role:MaterialRole;colors:CustomerColor[];images:CatalogImage[]};
export type CustomerDecoration={id:string;name:string;description:string;specs:{id:string;label:string}[]};
export type CustomerProduct={id:string;name:string;code:string;description:string;images:CatalogImage[];sizes:{id:string;label:string}[];materials:CustomerMaterial[];decorations:CustomerDecoration[]};
export type CustomerCatalog={name:string;description:string;presentation:CatalogPresentation;products:CustomerProduct[]};

/** Public-facing projection excludes vendor costs, SKU-level quotations, inactive/unlinked specs, internal policy and contact records. */
export function projectCustomerCatalog(c:Catalog,profile:Record<string,string>={}):CustomerCatalog{
 return {name:profile.name?.trim()||"แค็ตตาล็อกสินค้า",presentation:c.presentation??defaultPresentation(profile),description:profile.type?.trim()||"เลือกแบบสินค้าและรายละเอียดเพื่อขอใบเสนอราคา",products:c.products.filter(p=>p.enabled).map(p=>({
  id:p.id,name:p.name,code:p.code,description:p.description,images:p.images??[],sizes:p.sizes.map(s=>({id:s.id,label:sizeLabel(s)})),
  materials:availableCatalogMaterials(c,p).filter(m=>["primary","secondary","accessory"].includes(p.materialRoles[m.id])).map(m=>{
   const role=p.materialRoles[m.id] as MaterialRole;
   const family=(c.materialFamilies??[]).find(f=>f.id===m.familyId);
   const colors=role==="primary"?availableProductColors(p,m):m.colors;
   return {id:m.id,label:materialDisplayName(c,m),familyId:family?.id??m.id,familyName:family?.name??m.name,specName:family?m.name:"มาตรฐาน",role,colors:colors.map(name=>({name,hex:hexForColor(name,m.colorHex)})),images:m.images??[]};
  }),
  decorations:(c.decorations??[]).filter(d=>d.enabled&&p.decorationIds?.includes(d.id)).map(d=>({id:d.id,name:d.name,description:d.description,specs:d.rules.map(r=>({id:r.id,label:r.label}))}))
 }))};
}
export type MaterialSelection={materialId:string;colors:string[];partName:string};
export type InquirySelection={primarySelections?:Record<string,MaterialSelection[]>;secondarySelections?:Record<string,MaterialSelection[]>;sizeIds?:string[];sizeQuantities?:Record<string,string>;sizeId:string;materialFamilyId?:string;materialId:string;color:string;extraMaterials:string[];decorations:string[];decorationSpecs:Record<string,string>;quantity:string;notes:string;primaryNotes:string;accessoryNotes:string;decorationNotes:string};
export const emptyInquiry=():InquirySelection=>({primarySelections:{},secondarySelections:{},sizeIds:[],sizeQuantities:{},sizeId:"",materialFamilyId:"",materialId:"",color:"",extraMaterials:[],decorations:[],decorationSpecs:{},quantity:"",notes:"",primaryNotes:"",accessoryNotes:"",decorationNotes:""});
export function sizeQuantitySummary(selection:InquirySelection){
 const ids=selection.sizeIds?.length?selection.sizeIds:selection.sizeId?[selection.sizeId]:[];
 const quantities=selection.sizeQuantities??{};
 const active=Object.values(quantities).some(v=>v!=="");
 const validEntry=(v:string|undefined)=>typeof v==="string"&&/^[1-9]\d{0,8}$/.test(v);
 const total=ids.reduce((sum,id)=>sum+(validEntry(quantities[id])?Number(quantities[id]):0),0);
 const complete=active&&ids.length>0&&ids.every(id=>validEntry(quantities[id]))&&Object.keys(quantities).every(id=>ids.includes(id))&&total<=999999999;
 return {active,total,complete,quantity:active?(total?String(total):""):selection.quantity};
}
export function buildInquiry(product:CustomerProduct,selection:InquirySelection,allowIncomplete=false):{text:string;needsReview:boolean}|null{
 const distribution=sizeQuantitySummary(selection);
 const quantityValid=/^[1-9]\d{0,8}$/.test(distribution.quantity)&&(!distribution.active||distribution.complete);
 if((!allowIncomplete&&!quantityValid)||selection.notes.length>1500||selection.primaryNotes.length>1000||selection.accessoryNotes.length>500||selection.decorationNotes.length>500)return null;
 const chosenSizeIds=selection.sizeIds?.length?selection.sizeIds:selection.sizeId?[selection.sizeId]:[];
 const chosenSizes=chosenSizeIds.map(id=>id==="custom"?(selection.notes.trim()?"ขนาดพิเศษตามหมายเหตุ":"ขนาดพิเศษ (ยังไม่ระบุขนาด)"):product.sizes.find(s=>s.id===id)?.label);
 if(chosenSizes.some(s=>s===undefined)||new Set(chosenSizeIds).size!==chosenSizeIds.length)return null;
 const material=product.materials.find(m=>m.id===selection.materialId&&m.role==="primary");
 const family=product.materials.find(m=>m.familyId===selection.materialFamilyId&&m.role==="primary");
 if(selection.materialFamilyId&&selection.materialFamilyId!=="custom"&&!family)return null;
 if(material&&selection.materialFamilyId&&material.familyId!==selection.materialFamilyId)return null;

 if(selection.materialId&&selection.materialId!=="custom"&&!material)return null;
 if(selection.color&&(!material||!material.colors.some(c=>c.name===selection.color)))return null;
 const primaryPicks=selection.primarySelections??{},secondaryPicks=selection.secondarySelections??{};
 const describe=(picks:Record<string,MaterialSelection[]>,role:"primary"|"secondary")=>{
  const lines:string[]=[];let review=false;
  for(const [familyId,parts] of Object.entries(picks)){
   const family=product.materials.find(m=>m.familyId===familyId&&m.role===role);
   if(!family||!Array.isArray(parts)||!parts.length||parts.length>10)return null;
   if(parts.length>1)review=true;
   if(new Set(parts.map(p=>p.materialId)).size!==parts.length)return null;
   for(const pick of parts){
    const spec=product.materials.find(m=>m.id===pick.materialId&&m.familyId===familyId&&m.role===role);
    if((pick.materialId&&!spec)||typeof pick.partName!=="string"||pick.partName.length>100||!Array.isArray(pick.colors)||new Set(pick.colors).size!==pick.colors.length||pick.colors.some(color=>!spec?.colors.some(c=>c.name===color)))return null;
    const prefix=pick.partName.trim()?pick.partName.trim()+": ":"";
    if(!spec){lines.push(prefix+family.familyName+" (ยังไม่ระบุสเปก)");review=true;}
    else {lines.push(prefix+spec.label+" / สี "+(pick.colors.join(", ")||"ขอคำแนะนำ"));if(pick.colors.length!==1)review=true;}
   }
  }
  return {lines,review:review||lines.length>1};
 };
 const primary=describe(primaryPicks,"primary"),secondary=describe(secondaryPicks,"secondary");if(!primary||!secondary)return null;
 const extras=selection.extraMaterials.map(id=>product.materials.find(m=>m.id===id&&m.role!=="primary"));
 const decos=selection.decorations.map(id=>product.decorations.find(d=>d.id===id));
 if(extras.some(x=>!x)||decos.some(x=>!x))return null;
 if(!allowIncomplete&&chosenSizeIds.includes("custom")&&!selection.notes.trim())return null;
 if(!allowIncomplete&&selection.materialId==="custom"&&!selection.notes.trim()&&!selection.primaryNotes.trim())return null;
 const decorationText=decos.map(d=>{const spec=selection.decorationSpecs[d!.id];const s=d!.specs.find(r=>r.id===spec);return s?d!.name+" / "+s.label:d!.name+" (ขอคำแนะนำสเปก)"});
 const needsReview=primary.review||secondary.review||secondary.lines.length>0||!quantityValid||Boolean(selection.notes.trim()||selection.primaryNotes.trim()||selection.accessoryNotes.trim()||selection.decorationNotes.trim())||chosenSizes.length!==1||chosenSizeIds.includes("custom")||(!primary.lines.length&&(!material||!selection.color))||decos.some(d=>!d!.specs.some(r=>r.id===selection.decorationSpecs[d!.id]));
 return {text:[
  "ขอประเมินราคาจากแค็ตตาล็อกสินค้า",
  "สินค้า: "+product.name+(product.code?" ("+product.code+")":""),
  "ไซซ์/ขนาด: "+(chosenSizes.length?chosenSizes.join(", "):"ขอคำแนะนำ"),
  ...(primary.lines.length?["วัตถุดิบหลัก:",...primary.lines,...(selection.materialId==="custom"?["วัสดุอื่นตามหมายเหตุ"]:[])]:["วัตถุดิบหลัก: "+(material?.label??(selection.materialId==="custom"?"วัสดุอื่นตามหมายเหตุ":family?family.familyName+" (ยังไม่ระบุสเปก)":"ขอคำแนะนำ")),"สีหลัก: "+(selection.color||"ขอคำแนะนำ")]),
  "รายละเอียดวัตถุดิบหลักเพิ่มเติม: "+(selection.primaryNotes.trim()||"ไม่มี"),
  ...(secondary.lines.length?["วัตถุดิบประกอบ:",...secondary.lines]:[]),
  "วัสดุประกอบ/Accessories: "+(extras.map(m=>materialRoleLabels[m!.role]+": "+m!.label).join(", ")||"ยังไม่ระบุ"),
  "Accessories ที่ต้องการเพิ่มเติม: "+(selection.accessoryNotes.trim()||"ไม่มี"),
  "งานตกแต่ง: "+(decorationText.join(", ")||"ไม่ระบุ"),
  "รายละเอียดงานตกแต่งเพิ่มเติม: "+(selection.decorationNotes.trim()||"ไม่มี"),
  ...(distribution.active?["จำนวนแยกตามไซซ์:",...chosenSizeIds.map((id,i)=>chosenSizes[i]+": "+(/^[1-9]\d{0,8}$/.test(selection.sizeQuantities?.[id]??"")?selection.sizeQuantities![id]+" หน่วย":"ยังไม่ระบุ"))]:[]),
  (chosenSizes.length>1?"จำนวนรวม: ":"จำนวน: ")+(quantityValid?distribution.quantity+" หน่วย":distribution.active&&distribution.total>0?distribution.total+" หน่วย (ยังไม่ครบ)":"ยังไม่ระบุ"),
  "ความต้องการเพิ่มเติม: "+(selection.notes.trim()||"ไม่มี"),
  "กรุณาตรวจสอบรายละเอียดและประเมินราคา"
 ].join("\n"),needsReview};
}
/** A request for assessment is not a confirmed quote. Keep real quantity validation,
 * allow unknown custom details and flag them honestly for the store to follow up. */
export function buildInquiryForSend(product:CustomerProduct,selection:InquirySelection){
 const distribution=sizeQuantitySummary(selection);
 if(!/^[1-9]\d{0,8}$/.test(distribution.quantity)||(distribution.active&&!distribution.complete))return null;
 return buildInquiry(product,selection,true);
}
/** Official OA deep link only. Never guess a LINE ID from a shortened URL. */
export function lineInquiryUrl(lineId:string,text=""):string|null{
 if(!/^@[a-zA-Z0-9._-]{1,100}$/.test(lineId.trim()))return null;
 return "https://line.me/R/oaMessage/"+encodeURIComponent(lineId.trim())+(text?"/?"+encodeURIComponent(text):"");
}
