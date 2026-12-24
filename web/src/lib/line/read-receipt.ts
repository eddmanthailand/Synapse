/** Only use tokens from a verified LINE webhook, never trust posted client tokens. */
export function validReadToken(value:unknown):value is string {
 return typeof value==="string"&&value.length>0&&value.length<=1024&&!/[\x00-\x20\x7f]/.test(value);
}
export async function markLineRead(readToken:unknown,accessToken:string|undefined):Promise<boolean>{
 if(!validReadToken(readToken)||!accessToken)return false;
 try{
  const response=await fetch("https://api.line.me/v2/bot/chat/markAsRead",{method:"POST",headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},body:JSON.stringify({markAsReadToken:readToken}),signal:AbortSignal.timeout(4000)});
  return response.ok;
 }catch{return false}
}
