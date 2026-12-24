import test from "node:test";
import assert from "node:assert/strict";
import {build} from "esbuild";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const compiled=await build({
 stdin:{contents:`import React from "react";import {renderToStaticMarkup} from "react-dom/server";import OwnerAssistantMobile from "@/components/owner-assistant-mobile";import OwnerPreviewWorkspace from "@/components/owner-preview-workspace";import {ownerRouteForLabel,ownerScreenForPath,ownerNavigationCommand} from "@/lib/owner-capabilities";export const mobile=()=>renderToStaticMarkup(<OwnerAssistantMobile/>);export const staff=()=>renderToStaticMarkup(<OwnerPreviewWorkspace screen="staff"/>);export const routes=()=>[ownerRouteForLabel("พนักงานและสิทธิ์"),ownerScreenForPath("/admin/staff-preview","https://localhost"),ownerNavigationCommand("เปิดเมนูพนักงานและสิทธิ์")];`,resolveDir:process.cwd(),loader:"tsx"},
 bundle:true,platform:"node",format:"cjs",write:false,loader:{".css":"empty"},logOverride:{"empty-import-meta":"silent"},external:["react","react/jsx-runtime","react-dom","react-dom/server"],
 plugins:[{name:"mock-next-link-only",setup(b){b.onResolve({filter:/^next\/link$/},()=>({path:"link",namespace:"mock"}));b.onResolve({filter:/^next\/navigation$/},()=>({path:"navigation",namespace:"mock"}));b.onLoad({filter:/.*/,namespace:"mock"},args=>({loader:"jsx",contents:args.path==="link"?'import React from "react";export default function Link(props){return <a {...props}/>;}':'export const usePathname=()=>"/admin/staff-preview";export const useRouter=()=>({push(){},refresh(){}});'}));}}]
});
const module={exports:{}};new Function("require","module","exports",compiled.outputFiles[0].text)(require,module,module.exports);
const {mobile,staff,routes}=module.exports;
test("staff directory renders selected sidebar route and permission distinction",()=>{const html=staff();assert.match(html,/aria-label="พนักงานและสิทธิ์" aria-current="page"/);assert.match(html,/href="\/admin\/staff-preview"/);assert.match(html,/ทะเบียนทีมและผู้รับผิดชอบงาน/);assert.match(html,/ยังไม่สร้างบัญชีผู้ใช้หรือให้สิทธิ์เข้าใช้งานระบบแก่พนักงาน/);assert.match(html,/กำลังโหลดทะเบียนทีม/);});
test("PWA navigation enables same staff route and shared route resolver",()=>{const html=mobile();const menu=html.split("</button>").find(part=>part.endsWith("พนักงานและสิทธิ์"));assert(menu);const tag=menu.slice(menu.lastIndexOf("<button"));assert(!tag.slice(0,tag.indexOf("> ".trim())).includes("disabled"));assert.deepEqual(routes(),["/admin/staff-preview","staff",{path:"/admin/staff-preview",label:"พนักงานและสิทธิ์"}]);});
