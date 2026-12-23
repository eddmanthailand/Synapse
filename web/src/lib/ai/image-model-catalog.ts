/** OpenRouter Image API catalog: pricing is endpoint-specific, not inferred from chat tokens. */
export type ImageModel={id:string;name:string;capabilities:string[]};
export type ImagePrice={billable:string;unit:string;costUsd:number;qualifiers:string};
export type ImageEndpoint={provider:string;pricing:ImagePrice[];capabilities:string[]};
export const IMAGE_PROFILES=["owner_image_generation","super_admin_image_generation"] as const;
export function isImageProfile(profile:string):boolean{return (IMAGE_PROFILES as readonly string[]).includes(profile);}
export function isModelSlug(value:unknown):value is string{return typeof value==="string"&&value.length<=200&&/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.:-]+$/.test(value)&&!value.split("/").some(v=>v==="."||v==="..");}
const record=(v:unknown):Record<string,unknown>|null=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
function capabilities(value:unknown):string[]{
 const params=record(value);if(!params)return [];
 return Object.entries(params).map(([name,p])=>{
  const x=record(p);if(!x)return name;
  if(Array.isArray(x.values))return name+": "+x.values.filter(v=>typeof v==="string"||typeof v==="number").join(", ");
  if(typeof x.min==="number"&&typeof x.max==="number")return name+": "+x.min+"–"+x.max;
  return name;
 });
}
export function parseImageModels(payload:unknown):ImageModel[]|null{
 const data=record(payload)?.data;if(!Array.isArray(data))return null;
 return data.flatMap(v=>{const x=record(v);if(!x||!isModelSlug(x.id))return [];
 return [{id:x.id,name:typeof x.name==="string"?x.name:x.id,capabilities:capabilities(x.supported_parameters)}];}).sort((a,b)=>a.name.localeCompare(b.name));
}
export function parseImageEndpoints(payload:unknown,modelId:string):ImageEndpoint[]|null{
 const x=record(payload);if(!x||x.id!==modelId||!Array.isArray(x.endpoints))return null;
 return x.endpoints.flatMap(v=>{
  const e=record(v);if(!e)return [];
  const provider=typeof e.provider_name==="string"?e.provider_name:typeof e.provider_slug==="string"?e.provider_slug:"ไม่ระบุผู้ให้บริการ";
  const pricing=(Array.isArray(e.pricing)?e.pricing:[]).flatMap(p=>{
   const r=record(p);if(!r||typeof r.billable!=="string"||typeof r.unit!=="string"||typeof r.cost_usd!=="number"||!Number.isFinite(r.cost_usd)||r.cost_usd<0)return [];
   const qualifiers=Object.fromEntries(Object.entries(r).filter(([k])=>!["billable","unit","cost_usd"].includes(k)));
   return [{billable:r.billable,unit:r.unit,costUsd:r.cost_usd,qualifiers:Object.keys(qualifiers).length?JSON.stringify(qualifiers):""}];
  });
  return [{provider,pricing,capabilities:capabilities(e.supported_parameters)}];
 });
}
