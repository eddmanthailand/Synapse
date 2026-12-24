export const costKinds=["product","material","decoration"] as const;
export type CostKind=typeof costKinds[number];
export const costKindLabels:Record<CostKind,string>={product:"สินค้า",material:"วัตถุดิบ",decoration:"งานตกแต่ง"};
export type CostValue={unit_cost_satang:number|null;cost_unit:string;notes:string};
export type CostRow=CostValue&{revision:string|null};
export const emptyCost=():CostRow=>({unit_cost_satang:null,cost_unit:"",notes:"",revision:null});
export const validCostKind=(v:unknown):v is CostKind=>costKinds.includes(v as CostKind);
export const validCostId=(v:unknown):v is string=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(v);
export const validRevision=(v:unknown):v is string|null=>v===null||typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
export function costSatang(text:string):number|null{if(text.trim()==="")return null;if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(text.trim()))throw Error("กรุณากรอกต้นทุนไม่ติดลบ ทศนิยมไม่เกินสองตำแหน่ง");const [whole,fraction=""]=text.trim().split(".");return Number(whole)*100+Number(fraction.padEnd(2,"0"));}
export function parseCost(value:unknown):CostValue{const v=value as Record<string,unknown>;if(!v||typeof v!=="object"||!(v.unit_cost_satang===null||Number.isSafeInteger(v.unit_cost_satang)&&Number(v.unit_cost_satang)>=0&&Number(v.unit_cost_satang)<=9999999999)||typeof v.cost_unit!=="string"||v.cost_unit.trim().length>80||v.unit_cost_satang!==null&&!v.cost_unit.trim()||typeof v.notes!=="string"||v.notes.length>1000)throw Error("ตรวจต้นทุน หน่วย และหมายเหตุ");return {unit_cost_satang:v.unit_cost_satang as number|null,cost_unit:v.cost_unit.trim(),notes:v.notes};}
export function costText(v:number|null){return v===null?"ยังไม่ระบุ":(v/100).toFixed(2)+" บาท";}