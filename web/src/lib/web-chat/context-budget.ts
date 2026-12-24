type Input={latest:string;latestOwnerReply?:unknown;pendingQuotes?:unknown[];focusedProduct:unknown;comparisonProducts:unknown[];catalog:Record<string,unknown>;history:{who:string;text:string}[]};
export const webCreditReservationCap=10_000_000;
export function webReservedMicros(prompt:string,user:string,rate:number,multiplier:number,image:boolean,maxTokens=1024){
 // Preserve the existing conservative byte-based upper bound and provider caps.
 return Math.ceil((Buffer.byteLength(prompt+user,"utf8")+1024+(image?2048:0))*rate*multiplier+maxTokens*2*rate*multiplier+(image?0.001*rate*multiplier*1e6:0));
}
export function fitWebContext(prompt:string,input:Input,rate:number,multiplier:number,image=false){
 const context:Input={...input,history:[...input.history],catalog:{...input.catalog}};
 // The latest customer message is already in latest. Do not pay to send it twice.
 if(context.history.at(-1)?.who==="customer"&&context.history.at(-1)?.text===context.latest.slice(0,500))context.history.pop();
 const size=()=>{const user=JSON.stringify(context);return {user,reserve:webReservedMicros(prompt,user,rate,multiplier,image)};};
 let result=size();
 while(result.reserve>webCreditReservationCap&&context.history.length){context.history.shift();result=size();}
 // Keep focused/comparison records and the actual published count intact. Cut
 // optional detail lists only if trimming the previous turns was insufficient.
 for(const key of ["decorationLibrary","materialLibrary","products","productIndex"]){
  if(!Array.isArray(context.catalog[key]))continue;
  const items=[...(context.catalog[key] as unknown[])];context.catalog[key]=items;
  while(result.reserve>webCreditReservationCap&&items.length){items.pop();result=size();}
 }
 return result.reserve>0&&result.reserve<=webCreditReservationCap?{...result,historyCount:context.history.length}:null;
}
