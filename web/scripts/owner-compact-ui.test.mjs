import test from "node:test";
import assert from "node:assert/strict";
import {build} from "esbuild";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url);
const compiled=await build({
 stdin:{contents:`import React from "react";import {renderToStaticMarkup} from "react-dom/server";import OwnerAssistantMobile from "@/components/owner-assistant-mobile";import OwnerPreviewWorkspace from "@/components/owner-preview-workspace";import AdminAssistantWorkspace from "@/components/admin-assistant-workspace";export const admin=()=>renderToStaticMarkup(<AdminAssistantWorkspace><div>ฟอร์มธุรกิจ</div></AdminAssistantWorkspace>);export const mobile=()=>renderToStaticMarkup(<OwnerAssistantMobile/>);export const workspace=(screen="profile")=>renderToStaticMarkup(<OwnerPreviewWorkspace screen={screen}/>);`,resolveDir:process.cwd(),loader:"tsx"},
 bundle:true,platform:"node",format:"cjs",write:false,loader:{".css":"empty"},logOverride:{"empty-import-meta":"silent"},external:["react","react/jsx-runtime","react-dom","react-dom/server"],
 plugins:[{name:"mock-next-link-only",setup(b){b.onResolve({filter:/^next\/link$/},()=>({path:"link",namespace:"mock"}));b.onResolve({filter:/^next\/navigation$/},()=>({path:"navigation",namespace:"mock"}));b.onLoad({filter:/.*/,namespace:"mock"},args=>({loader:"jsx",contents:args.path==="link"?'import React from "react";export default function Link(props){return <a {...props}/>;}':'export const usePathname=()=>"/admin/business-forms";export const useRouter=()=>({push(){},refresh(){}});'}));}}]
});
const module={exports:{}};
new Function("require","module","exports",compiled.outputFiles[0].text)(require,module,module.exports);
const {mobile,workspace,admin}=module.exports;
test("Owner mobile chat has clean composer with three icon buttons and no exposed tool tiles",()=>{
 const html=mobile();
 assert.match(html,/aria-label="เพิ่มเครื่องมือ"/);
 assert.match(html,/aria-label="พูดเป็นข้อความ"/);
 assert.match(html,/aria-label="ส่งข้อความ"/);
 assert.match(html,/aria-label="ตัวเลือกบทสนทนา"/);
 assert.match(html,/aria-expanded="false"/);
 assert.match(html,/placeholder="พิมพ์ข้อความ…"/);
 for(const label of ["สร้าง / แก้ไขภาพ","เลือกลูกค้า","เริ่มบทสนทนาใหม่","ดูบทสนทนาเดิม","เปิดแจ้งเตือน","ติดตั้ง AI ผู้ช่วย"])assert.ok(!html.includes(">"+label+"<"),label);
 assert.match(html,/ใช้ AI Credit/);
 const source=readFileSync("src/components/owner-assistant-chat.tsx","utf8");
 for(const handler of ["fileInput.current?.click()","setImagesOpen(v=>!v)","void loadRooms()","void newConversation()","void loadEarlier(true)","onSubmit={send}","onDrop={"])assert.ok(source.includes(handler),handler);
});
test("Owner mobile workspace exposes one collapsed menu, retains shared route links and sub-section selector",()=>{
 const html=workspace();
 assert.match(html,/aria-label="เมนู Owner"[^>]*aria-expanded="false"/);
 assert.match(html,/aria-controls="owner-preview-sidebar"/);
 for(const route of ["/admin/business-form-preview","/admin/business-catalog-preview","/admin/business-showcase-preview","/admin/customer-chat-preview","/admin/jobs-preview","/admin/ai-credit-preview"])assert.ok(html.includes('href="'+route+'"'),route);
 assert.match(html,/class="sandbox-mobile-section-select"/);
 assert.match(html,/class="owner-mobile-page-title">ข้อมูลธุรกิจ/);
 const css=readFileSync("src/app/styles/owner-sidebar.css","utf8");
 assert.ok(css.includes(":is(.owner-preview-shell,.admin-preview-shell) :is(.owner-preview-sidebar,.admin-preview-sidebar){display:none}"));
 assert.ok(css.includes(".is-mobile-nav-open :is(.owner-preview-sidebar,.admin-preview-sidebar){display:block;position:fixed"));
});

test("all current Owner pages share collapsed mobile shell and keep the assistant launcher",()=>{
 for(const screen of ["profile","catalog","showcase","customers","jobs","webchat","credits"]){
  const html=workspace(screen);assert.match(html,/aria-label="เมนู Owner"[^>]*aria-expanded="false"/,screen);assert.match(html,/AI ผู้ช่วย/,screen);
 }
});
test("Super Admin uses the same collapsed mobile workspace menu, retains navigation and a clean chat composer",()=>{
 const html=admin();
 assert.match(html,/aria-label="เมนู Super Admin"[^>]*aria-expanded="false"/);
 assert.match(html,/aria-controls="admin-preview-sidebar"/);
 assert.match(html,/class="owner-mobile-page-title">ฟอร์มธุรกิจ/);
 for(const route of ["/admin","/admin/connections","/admin/ai-model","/admin/business-forms"])assert.ok(html.includes('href="'+route+'"'),route);
 assert.match(html,/aria-label="ข้อความถึง AI ผู้ช่วย Super Admin"/);
 assert.match(html,/aria-label="ส่งข้อความ"/);
});
