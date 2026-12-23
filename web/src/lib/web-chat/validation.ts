export const webSessionSeconds=90*24*3600;
export function verifiedLineIdentity(value:unknown,channelId:string,nonce:string,now=Date.now()){
 if(!value||typeof value!=="object")return null;
 const user=value as Record<string,unknown>;
 if(user.iss!=="https://access.line.me"||user.aud!==channelId||user.nonce!==nonce||typeof user.exp!=="number"||!Number.isFinite(user.exp)||user.exp*1000<=now||typeof user.sub!=="string"||!/^U[a-f0-9]{32}$/i.test(user.sub))return null;
 return {lineUserId:user.sub,displayName:typeof user.name==="string"&&user.name.trim()?user.name.slice(0,200):"ลูกค้า LINE"};
}
export function webMessage(value:unknown){
 if(!value||typeof value!=="object")return null;
 const input=value as Record<string,unknown>;
 if(typeof input.id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(input.id)||typeof input.body!=="string"||!input.body.trim()||input.body.length>8000)return null;
 return {id:input.id,body:input.body.trim()};
}
