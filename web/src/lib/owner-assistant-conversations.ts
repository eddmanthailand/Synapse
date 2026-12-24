export const historyPageSize=40;
export const recentModelMessages=24;
export const byteLength=(v:unknown)=>new TextEncoder().encode(JSON.stringify(v)).length;
type Message={role:string;body:string;created_at:string;request_id:string};
/** API rows are newest-first. Same-request messages inserted atomically can share a timestamp:
 * keep the Owner's message before the Assistant's reply, independent of DB tie order. */
export function chronologicalHistory<T extends {role:string;created_at:string;request_id:string}>(newest:readonly T[]):T[]{
 const rows=[...newest].reverse();
 for(let start=0;start<rows.length;){
  let end=start+1;
  while(end<rows.length&&rows[end].created_at===rows[start].created_at&&rows[end].request_id===rows[start].request_id)end++;
  if(end-start>1)rows.splice(start,end-start,...rows.slice(start,end).sort((a,b)=>(a.role==="user"?0:a.role==="assistant"?1:2)-(b.role==="user"?0:b.role==="assistant"?1:2)));
  start=end;
 }
 return rows;
}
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

/** Preserve the full most recent answered turn for follow-ups such as “do all of that”.
 * Older history is bounded separately; previous answers are evidence of advice, not authority. */
export function latestAnsweredTurn(newest:Message[],skip=0){
 const answer=newest.filter(m=>m.role==="assistant")[skip];if(!answer)return null;
 const question=newest.find(m=>m.role==="user"&&m.request_id===answer.request_id);
 return {requestId:answer.request_id,question:question?.body??"",answer:answer.body};
}

export function answeredTurnIndex(newest:Message[],max=12){
 return newest.filter(m=>m.role==="assistant").slice(0,max).map(answer=>({requestId:answer.request_id,question:(newest.find(m=>m.role==="user"&&m.request_id===answer.request_id)?.body??"").slice(0,350),answer:answer.body.length>500?answer.body.slice(0,300)+" … "+answer.body.slice(-200):answer.body}));
}
export function referencedAnsweredTurns(newest:Message[],references:string[]){
 return [...new Set(references)].slice(0,3).flatMap(id=>{const answer=newest.find(m=>m.role==="assistant"&&m.request_id===id);if(!answer)return [];const question=newest.find(m=>m.role==="user"&&m.request_id===id);return [{requestId:id,question:question?.body??"",answer:answer.body}];});
}

/** Maintain local deterministic turns between their nearest persisted anchors when polling history. */
export function mergeConversationTimeline<T extends {id?:string}>(prior:T[],server:T[]):T[]{
 const index=new Map(server.flatMap((m,i)=>m.id?[[m.id,i] as const]:[]));
 if(!prior.some(m=>m.id&&index.has(m.id)))return [...server,...prior];
 const prefix:T[]=[],buckets=new Map<number,T[]>();let anchor=-1;
 for(const m of prior){const known=m.id?index.get(m.id):undefined;if(known!==undefined){anchor=known;continue;}if(anchor<0)prefix.push(m);else{const bucket=buckets.get(anchor)??[];bucket.push(m);buckets.set(anchor,bucket);}}
 return [...prefix,...server.flatMap((m,i)=>[m,...(buckets.get(i)??[])])];
}
