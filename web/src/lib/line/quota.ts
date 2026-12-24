export type LineQuota={limit:number|null;used:number;remaining:number|null;updatedAt:string};
const amount=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
export function parseLineQuota(limit:unknown,usage:unknown,now=new Date()):LineQuota|null{
 const l=limit as {type?:unknown;value?:unknown}|null,u=usage as {totalUsage?:unknown}|null;
 if(!l||!u||!amount(u.totalUsage))return null;
 if(l.type==="none")return {limit:null,used:u.totalUsage,remaining:null,updatedAt:now.toISOString()};
 if(l.type!=="limited"||!amount(l.value))return null;
 return {limit:l.value,used:u.totalUsage,remaining:Math.max(0,l.value-u.totalUsage),updatedAt:now.toISOString()};
}
let cache:{destination:string;value:LineQuota;expires:number}|null=null;
export async function fetchLineQuota(destination:string,token:string|undefined):Promise<LineQuota|null>{
 if(!token||!destination)return null;
 if(cache?.destination===destination&&cache.expires>Date.now())return cache.value;
 const get=async(path:string)=>{const r=await fetch("https://api.line.me/v2/bot/message/"+path,{headers:{Authorization:"Bearer "+token},cache:"no-store",signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error("quota unavailable");return r.json()};
 try{const [limit,usage]=await Promise.all([get("quota"),get("quota/consumption")]);const value=parseLineQuota(limit,usage);if(value)cache={destination,value,expires:Date.now()+60000};return value}catch{return null}
}
