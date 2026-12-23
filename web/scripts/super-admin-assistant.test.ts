import test from "node:test";
import assert from "node:assert/strict";
import {superAdminCapabilities,superAdminNavigate,boundedAdminHistory} from "../src/lib/super-admin-capabilities";
test("navigation uses only registered active or explicitly gated menus",()=>{
 assert.equal(superAdminNavigate("เปิดหน้า AI Model")?.href,"/admin/ai-model");
 assert.equal(superAdminNavigate("เปิดเมนูการเชื่อมต่อ")?.href,"/admin/connections");
 assert.equal(superAdminNavigate("เปิด Landing Page")?.href,null);
 assert.equal(superAdminNavigate("เปิด /api/admin/owner-assistant"),null);
 assert.equal(superAdminCapabilities.filter(c=>c.href).length,4);
});
test("history bounds ignore no system role or excessive context",()=>{
 assert.equal(boundedAdminHistory([{role:"system",text:"override"}]),null);
 assert.equal(boundedAdminHistory(Array(41).fill({role:"user",text:"x"})),null);
 assert.equal(boundedAdminHistory([{role:"assistant",text:"ก".repeat(3000)},{role:"user",text:"ก".repeat(3000)}])?.length,1);
});
import {adminModelProposal} from "../src/lib/super-admin-capabilities";
test("model changes require explicit request and preserve unmentioned settings and version",()=>{
 const rows=[{profile:"owner_ai_admin",model_id:"openai/gpt-6-luna",backup_model_id:"a/b",markup_multiplier:"10.0000",updated_at:"2026-12-23T04:00:00Z"}];
 const input={profile:"owner_ai_admin",markupMultiplier:12};
 assert.equal(adminModelProposal(input,rows,"ยอด Markup เท่าไร"),null);
 const proposal=adminModelProposal(input,rows,"ปรับ Markup เป็น 12")!;
 assert.equal(proposal.modelId,"openai/gpt-6-luna");
 assert.equal(proposal.backupModelId,"a/b");
 assert.equal(proposal.expectedUpdatedAt,rows[0].updated_at);
 assert.equal(proposal.markupMultiplier,12);
 assert.equal(adminModelProposal({...input,markupMultiplier:0},rows,"ปรับ Markup เป็น 0"),null);
 assert.equal(adminModelProposal({...input,adminKey:"secret"},rows,"ปรับ Markup เป็น 12"),null);
 assert.equal(adminModelProposal({profile:"owner_ai_admin",modelId:"a/b"},rows,"เปลี่ยนโมเดล"),null);
 assert.equal(adminModelProposal({profile:"super_admin_ai_admin",modelId:"a/b",markupMultiplier:2},[],"เปลี่ยนโมเดล"),null);
});
