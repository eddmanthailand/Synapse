export const historyPageSize=40;
export const recentModelMessages=24;
export const byteLength=(v:unknown)=>new TextEncoder().encode(JSON.stringify(v)).length;
type Message={role:string;body:string;created_at:string;request_id:string};
export function buildConversationContext(newest:Message[],budget=6000,digest:unknown=[]){
 const recent: {role:string;text:string;request_id:string}[]=[];
 const olderOwnerExcerpts:{request_id:string;at:string;quote:string}[]=[];
 const turns=newest.filter(m=>m.role==="user"||m.role==="assistant");
 for(const m of turns.slice(0,recentModelMessages)){
  const next={role:m.role,text:m.body.slice(0,1000),request_id:m.request_id};
  if(byteLength([...recent,next])>budget*0.75)break;
  recent.push(next);
 }
 // Older excerpts reflect only user-reported intent, not confirmation or verified state.
 // Never include older assistant claims or customer/notice records.
 for(const m of turns.slice(recent.length).filter(m=>m.role==="user").slice(0,Array.isArray(digest)&&digest.length?3:100)){
  if(!/(ต้อง|ให้|ไม่|ตกลง|ขอ|ค้าง|กรุณา|อย่า|กำหนด|ไว้|confirm|must|don't|need)/i.test(m.body))continue;
  const next={request_id:m.request_id,at:m.created_at,quote:m.body.slice(0,250)};
  if(olderOwnerExcerpts.length>=8||byteLength({recent,olderOwnerExcerpts:[...olderOwnerExcerpts,next]})>budget)break;
  olderOwnerExcerpts.push(next);
 }
 const known=new Set([...recent,...olderOwnerExcerpts].map(x=>x.request_id));
 // Digest predates recent window; include only bounded owner excerpts with source ID.
 if(Array.isArray(digest))for(const item of digest){
  if(!item||typeof item.request_id!=="string"||typeof item.at!=="string"||typeof item.quote!=="string"||known.has(item.request_id))continue;
  const next={request_id:item.request_id,at:item.at,quote:item.quote.slice(0,250)};
  if(olderOwnerExcerpts.length>=8||byteLength({recent,olderOwnerExcerpts:[...olderOwnerExcerpts,next]})>budget)break;
  olderOwnerExcerpts.push(next);known.add(item.request_id);
 }
 return {recent:recent.reverse(),olderOwnerExcerpts:olderOwnerExcerpts.sort((a,b)=>a.at.localeCompare(b.at))};
}
