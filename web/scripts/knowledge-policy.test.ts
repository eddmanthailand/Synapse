import assert from "node:assert/strict";
import test from "node:test";
import {customerKnowledgePolicy,explicitlyRequestsHuman,labelGeneralReply,makePublicResearchQuery,requiresQuote} from "../src/lib/ai/knowledge-policy";
import {publicContext} from "../src/lib/ai/test-reply";
import {demoCatalog} from "../src/lib/business-catalog";
import {extractResearchReply,publicSearchTool} from "../src/lib/ai/public-research";
test("material comparison is not a quote; actual quote and human requests still guarded",()=>{
 assert(!requiresQuote("ผ้าแคนวาสกับ PVC ต่างกันอย่างไร"));
 assert(!requiresQuote("ทำไม PVC ราคาสูงกว่าแคนวาสโดยทั่วไป"));
 assert(requiresQuote("ขอใบเสนอราคา 300 ใบ"));
 assert(requiresQuote("ราคาเท่าไหร่ครับ"));
 assert(requiresQuote("ขอประเมินราคาจากแค็ตตาล็อกสินค้า"));
 assert(explicitlyRequestsHuman("ขอคุยกับแอดมิน"));
 assert(!explicitlyRequestsHuman("แคนวาสกับ PVC ต่างกันยังไง"));
 assert.match(customerKnowledgePolicy,/ความรู้ทั่วไป/);assert.match(customerKnowledgePolicy,/ห้ามเดา/);
 assert.equal(labelGeneralReply("ผ้าเคลือบ PVC เช็ดง่ายกว่าโดยขึ้นกับสเปก","general"),"โดยทั่วไป ผ้าเคลือบ PVC เช็ดง่ายกว่าโดยขึ้นกับสเปก");
});
test("research query constructed only from fixed public subject and aspect IDs",()=>{
 assert.match(makePublicResearchQuery({subjects:["canvas","pvc"],aspect:"comparison"})!,/cotton canvas fabric versus PVC coated textile fabric/);
 assert.equal(makePublicResearchQuery({subjects:["canvas","customer@example.com"],aspect:"comparison"}),null);
 assert.equal(makePublicResearchQuery({subjects:["canvas"],aspect:"ชื่อร้านและเบอร์โทร 0812345678"}),null);
 assert.equal(makePublicResearchQuery({subjects:["canvas","pvc","nylon","cotton"],aspect:"comparison"}),null);
 assert.equal(publicSearchTool.parameters.max_uses,1);assert.equal(publicSearchTool.parameters.max_total_results,3);
});
test("actual enabled material/decoration descriptions are supplied; internal costs are not",()=>{
 const material=demoCatalog.materials.find(m=>m.enabled)!;
 const decoration=demoCatalog.decorations!.find(d=>d.enabled)!;
 const c={...demoCatalog,materials:demoCatalog.materials.map(m=>m.id===material.id?{...m,spec:"ACTUAL-SPEC",referencePrice:"98765"}:m),decorations:demoCatalog.decorations!.map(d=>d.id===decoration.id?{...d,description:"ACTUAL-DECORATION",rules:d.rules.map(r=>({...r,price:"98765"}))}:d)};
 const raw=publicContext({name:"ร้านทดสอบ",privacy:"PRIVATE"},c,material.name+" "+decoration.name);
 const data=JSON.parse(raw);
 assert(data.materialLibrary.some((m:{spec:string})=>m.spec==="ACTUAL-SPEC"));
 assert(data.decorationLibrary.some((d:{description:string})=>d.description==="ACTUAL-DECORATION"));
 assert.doesNotMatch(raw,/98765|PRIVATE|referencePrice/);
 assert(Buffer.byteLength(raw,"utf8")<=5200);
});
test("only provider-reported executed search and trusted citation links may support researched answers",()=>{
 const example={usage:{server_tool_use_details:{web_search_requests:1}},choices:[{message:{content:"ข้อมูลการทดสอบทั่วไป [ลิงก์](https://untrusted.example/a)",annotations:[{type:"url_citation",url_citation:{url:"https://www.iso.org/standard/123.html"}},{type:"url_citation",url:"https://bad.example/x"}]}}]};
 const reply=extractResearchReply(example);assert.match(reply!,/https:\/\/www.iso.org/);assert.doesNotMatch(reply!,/untrusted.example|bad.example/);
 assert.equal(extractResearchReply({...example,usage:{server_tool_use_details:{web_search_requests:0}}}),null);
 assert.equal(extractResearchReply({...example,choices:[{message:{content:"คำตอบปลอม",annotations:[{type:"url_citation",url:"https://iso.org.evil.example/x"}]}}]}),null);
});
