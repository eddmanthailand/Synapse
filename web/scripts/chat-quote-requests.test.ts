import assert from "node:assert/strict";
import {test} from "node:test";
import {explicitQuoteRequest,quoteContext,recordQuoteRequest,type OpenQuote} from "../src/lib/chat-quote-requests";
test("explicit quote requests do not confuse casual price questions",()=>{
 assert.equal(explicitQuoteRequest("ขอประเมินราคาจากแค็ตตาล็อกสินค้า\n150 ใบ"),true);
 assert.equal(explicitQuoteRequest("ขอใบเสนอราคา"),true);
 assert.equal(explicitQuoteRequest("ราคาเท่าไรครับ"),false);
});
test("model context preserves multiple pending requests but excludes cancelled or finished requests",()=>{
 const rows:OpenQuote[]=["pending","cancelled","pending","resolved","unknown"].map((status,i)=>({source_id:String(i),status:status as OpenQuote["status"],body:"งาน "+i,requested_at:"2026-12-24"}));
 assert.deepEqual(quoteContext(rows).map(q=>q.request),["งาน 0","งาน 2","งาน 4"]);
});
test("unique source IDs prevent webhook redelivery from replacing another request",async()=>{
 const seen=new Map<string,unknown>();const db={from:(name:string)=>({upsert:(row:{source_id:string;body:string},options:{ignoreDuplicates:boolean})=>{assert.equal(name,"chat_test_quote_requests");assert.equal(options.ignoreDuplicates,true);if(!seen.has(row.source_id))seen.set(row.source_id,row.body);return Promise.resolve({error:null})}})};
 await recordQuoteRequest(db as never,"owner","line","user","msg1","ขอใบเสนอราคา 100 ใบ");
 await recordQuoteRequest(db as never,"owner","line","user","msg2","ขอใบเสนอราคา 200 ใบ");
 await recordQuoteRequest(db as never,"owner","line","user","msg1","ขอใบเสนอราคา 500 ใบ");
 assert.deepEqual([...seen.values()],["ขอใบเสนอราคา 100 ใบ","ขอใบเสนอราคา 200 ใบ"]);
});

test("older open requests are represented and count survives bounded context",()=>{
 const rows:OpenQuote[]=Array.from({length:18},(_,i)=>({source_id:String(i),body:"งาน "+i,requested_at:"2026-12-24",status:"pending"}));
 const context=quoteContext(rows);assert.equal(context.length,12);assert.equal(context[0].totalPending,18);assert.equal(context[11].reference,"#11");assert(context[0].detailsTruncated);
});
