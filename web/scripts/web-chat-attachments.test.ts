import assert from "node:assert/strict";
import test from "node:test";
import {allowedMime,visionEligible,filePath,safeName} from "../src/lib/web-chat/attachments";
function png(width:number,height:number){
 const b=new Uint8Array(24);b.set([137,80,78,71,13,10,26,10]);b.set([73,72,68,82],12);
 const v=new DataView(b.buffer);v.setUint32(16,width);v.setUint32(20,height);return b;
}
test("accept only expected magic and media type",()=>{
 assert(allowedMime(png(500,600),"image/png"));
 assert(!allowedMime(png(500,600),"image/jpeg"));
 assert(!allowedMime(new Uint8Array([60,115,118,103]),"image/png"));
 assert(allowedMime(new TextEncoder().encode("%PDF-1.7"),"application/pdf"));
 assert(!allowedMime(new TextEncoder().encode("%PDF-1.7"),"image/png"));
});
test("bounded low-detail image path; larger/multiple/PDF go to owner",()=>{
 assert(visionEligible(png(768,768),"image/png"));
 assert(!visionEligible(png(769,768),"image/png"));
 assert(!visionEligible(png(0,2),"image/png"));
 assert(!visionEligible(new TextEncoder().encode("%PDF-1.7"),"application/pdf"));
});
test("object path requires owner/customer/message/file UUIDs and filename sanitizes",()=>{
 const uuid="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
 assert.equal(filePath(uuid,uuid,uuid,uuid),[uuid,uuid,uuid,uuid].join("/"));
 assert.throws(()=>filePath(uuid,"../other",uuid,uuid));
 assert.equal(safeName("a/b\\c.pdf"),"a_b_c.pdf");
});
