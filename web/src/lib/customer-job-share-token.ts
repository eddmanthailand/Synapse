import {createHmac,timingSafeEqual} from "node:crypto";
import {validStatusJobId} from "./customer-job-status";
const ttlMs=15*60*1000;
export type ShareBinding={owner:string;job:string;customer:string;recipient:string;version:string;message:string};
export type ShareClaims=ShareBinding&{requestId:string;expires:number};
function mac(secret:string,domain:string,value:string){return createHmac("sha256",secret).update("synapse-job-status:"+domain+":v1:"+value).digest("base64url");}
export function makeStatusShareToken(binding:ShareBinding,requestId:string,secret:string,now=Date.now()){
 const claims:ShareClaims={...binding,requestId,expires:now+ttlMs};
 const encoded=Buffer.from(JSON.stringify(claims)).toString("base64url");
 return {token:encoded+"."+mac(secret,"preview",encoded),binding:mac(secret,"binding",JSON.stringify(binding)),expires:claims.expires};
}
export function readStatusShareToken(token:unknown,owner:string,secret:string,now=Date.now()){
 if(typeof token!=="string"||token.length>6000||!secret)return null;
 const parts=token.split(".");if(parts.length!==2||!parts.every(p=>/^[A-Za-z0-9_-]+$/.test(p)))return null;
 const expected=Buffer.from(mac(secret,"preview",parts[0])),actual=Buffer.from(parts[1]);
 if(expected.length!==actual.length||!timingSafeEqual(expected,actual))return null;
 try{
  const c=JSON.parse(Buffer.from(parts[0],"base64url").toString("utf8")) as ShareClaims;
  if(c.owner!==owner||![c.owner,c.job,c.customer,c.recipient,c.requestId].every(validStatusJobId)||typeof c.version!=="string"||!Number.isFinite(Date.parse(c.version))||typeof c.message!=="string"||!c.message||c.message.length>1500||!Number.isSafeInteger(c.expires)||c.expires>now+ttlMs+1000)return null;
  return {claims:c,allowNew:c.expires>now};
 }catch{return null;}
}
